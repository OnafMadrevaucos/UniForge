import MsgBox from "./models/msgBox.js";

import { LinkTooltip } from "./scripts/linkTooltip.js";
import { registerHook, triggerHook } from "./scripts/hooks.js";

import DBManager from "./db/dbManager.js";
import DBDocuments from "./db/dbDocuments.js";

import * as esm from "./common/uniforge-esm.mjs";
import lControl from "./common/leaflet/core.mjs";
import PDFManager from "./scripts/managers/pdfManager.js";
import FontManager from "./scripts/managers/fontManager.js";
import SettingsManager from "./scripts/managers/settingsManager.js";
import { set } from "./common/primitives/set.mjs";
import Slider from "./models/controls/slider.js";
import ProgressDialog from "./models/dialogs/progressDialog.js";
import Dialogs from "./models/dialogs/dialog.js";
import AboutForm from "./models/forms/aboutForm.js";
import FilePickerDialog from "./models/dialogs/filePickerDialog.js";
import WorldSelecionDialog from "./models/dialogs/worldSelectionDialog.js";
import TutorialDialog from "./models/dialogs/tutorialDialog.js";

import World from "./common/documents/world.mjs";

const ERROR_TYPE = {
    NO_DATABASE: 0
};

// Realiza as configurações iniciais da aplicação ao carregar o conteúdo do DOM.
document.addEventListener('DOMContentLoaded', async () => {
    const currentTheme = localStorage.getItem('misc.theme');

    // Configura o tema salvo no localStorage antes de inicializar o app para evitar flash de estilo.
    document.documentElement.setAttribute('data-theme', currentTheme || 'theme-neutral');

    await main();
});
// Limpa o armazenamento local ao fechar a janela.
window.addEventListener("beforeunload", onCloseApp);
window.addEventListener('themechange', onThemeChange);

/**
 * Função principal que inicializa a aplicação UniForge, configurando os elementos globais, reconstruindo os documentos, 
 * configurando URLs, analisando o corpo do HTML, configurando as barras de ferramentas, configurando o espaço de trabalho, 
 * registrando hooks, verificando o estado da aplicação e configurando o Leaflet.
 * 
 * @async
 * @returns {Promise<void>}
*/
async function main() {
    _setControlsVisibility(false);

    // Inicia o gerenciador de tooltips.
    uniforge.tooltips.misc.init();

    // Configura os valores globais do Sistema.
    await configureGlobals();

    //uniforge.settings.clear();

    // Indica que o Sistema está começando a verificação inicial da integridade dos dados e sistemas críticos ao UniForge.
    uniforge.settings.set('app.verified', false);

    // Verifica a integridade dos dados essenciais para o sistema.
    try {
        await verifyDatabase();

        await verifyWorld();
    } catch (error) {
        // Registra que a verificação do Mundo não foi concluída com sucesso.
        uniforge.settings.set('app.defaultWorld', null);

        // Houve um erro fatal na verificação do Sistema, aborte.
        await Dialogs.inform('Erro Fatal', `Ocorreu um erro fatal na verificação do mundo: ${error.message}. O UniForge será encerrado.`);

        uniforge.app.quit();
        return;
    }

    // Construa o espelho local dos documentos do Banco de Dados.
    await _rebuildDocs();

    // Injete as URLs padrões do sistema na variável global do UniForge.
    await configureURLs();

    // Verifica se a lista de teclas de Atalhos está cadastradas.
    verifyHotkeys();

    // Indica que o Sistema foi verificado e todos os sistemas e dados críticos foram verificados corretamente.
    uniforge.settings.set('app.verified', true);

    _setControlsVisibility(true);

    parseBody();

    await configureToolsBars();

    configureWorkspace();

    configureHooks();

    checkState();

    await configureLeaflet();

    activateMainListeners();


    uniforge.settings.set('app.showTutorial', true);

    if (uniforge.settings.get('app.showTutorial') || uniforge.settings.get('app.showTutorial') == undefined) {
        let result = await TutorialDialog.configDialog();
        if (result === true) uniforge.settings.set('app.showTutorial', false);
        else if (result == undefined || result == null) uniforge.settings.set('app.showTutorial', true);
    }

    // ------------------------------------------------------------------
    // FUNÇÕES DE VERIFICAÇÃO
    // ------------------------------------------------------------------

    /**
     * Verifica a integridade dos dados necessários para inicializar
     * o UniForge e executa as configurações necessárias.
     *
     * @async
     * @returns {Promise<boolean>} Indica se a verificação foi concluída.
     * @throws {Error} Caso alguma etapa de preparação falhe.
    */
    async function verifyDatabase() {
        try {
            // Verifica se o Banco de Dados já foi criado.
            if (!uniforge.settings.get('db.builded')) {
                // Verifica a integridade do banco de dados.
                await _verifyTables();
                // Informa que o Banco de Dados está criado corretamente.
                uniforge.settings.set('db.builded', true);
            }

        }
        // Qualquer erro na verificação dos sistemas críticos deve abortar a abertura do UniForge. 
        catch (error) {
            // Informa que o Banco de Dados não pode ser criado corretamente.
            uniforge.settings.set('db.builded', false);
            throw new Error(`${error.message}`);
        }
    }

    async function verifyWorld() {
        const defaultWID = uniforge.settings.get('app.defaultWorld');
        // Verifica se já existe um Mundo padrão para o sistema.
        if (!defaultWID) {
            // Se não houver, solicite o usuário que selecione um Mundo.
            let world = await WorldSelecionDialog.configDialog();

            // Verifica se o Mundo foi selecionado corretamente.
            if (world) {
                // Salva o identificador do Mundo padrão no sistema.
                uniforge.settings.set('app.defaultWorld', world.wid);

                uniforge.settings.set('misc.theme', world.theme);

                // Armazena localmente os dados do Mundo para consulta rápida.
                uniforge.world = Object.freeze(new World(world));

                // Se o Mundo usa mapa, verifica se o mapa está configurado. 
                if (world.hasMap && !uniforge.settings.get('leaflet.mainMap')) {
                    // Verifica a integridade do mapa principal.
                    await _verifyWorldMap();
                }
            }
            // Aborte se não houver Mundo selecionado ou os dados do Mundo estiver faltando. 
            else throw new Error('Não foi possível determinar os dados do Mundo selecionado.');
        }
        else {
            let world = await uniforge.db.getWorld(defaultWID);

            // Armazena localmente os dados do Mundo para consulta rápida.
            uniforge.world = Object.freeze(new World(world));
        }
    }

    function verifyHotkeys() {
        // Obtém a lista de teclas registradas no momento.
        let hk = uniforge.settings.get('misc.hotkeys');

        // A lista não existe ou está vazia?
        if (!hk || hk.length == 0) {
            uniforge.log.info('Teclas de atalho não foram configuradas. Reconstruíndo-as.')

            // Lista padrão de Teclas de Atalhos.
            hk = [
                {
                    icon: '',
                    key: 'Escape',
                    label: 'Fechar/cancelar operação'
                },
                {
                    icon: '',
                    key: 'Enter',
                    label: 'Confirma operação'
                },
                {
                    icon: '',
                    key: 'Ctrl + P',
                    label: 'Desenha Polígono'
                },
                {
                    icon: '',
                    key: 'Ctrl + C',
                    label: 'Desenha Círculo'
                },
                {
                    icon: '',
                    key: 'Ctrl + R',
                    label: 'Desenha Retângulo'
                },
                {
                    icon: '',
                    key: 'Ctrl + M',
                    label: 'Insere Marcador'
                },
                {
                    icon: '',
                    key: 'F1',
                    label: 'Abrir Códex'
                },
                {
                    icon: '',
                    key: 'F2',
                    label: 'Abrir Linhas do Tempo'
                },
                {
                    icon: '',
                    key: 'F9',
                    label: 'Abre Gerenciador de Formas do Leaflet'
                },
                {
                    icon: '',
                    key: 'F10',
                    label: 'Abre Lista de Objetos do Leaflet'
                },
                {
                    icon: '',
                    key: 'F12',
                    label: 'Sobre o Uniforge'
                },
                {
                    icon: '',
                    key: '<',
                    label: 'Retrocede 1 Ano'
                },
                {
                    icon: '',
                    key: 'Ctrl + <',
                    label: 'Retrocede 10 Anos'
                },
                {
                    icon: '',
                    key: '>',
                    label: 'Avança 1 Ano'
                },
                {
                    icon: '',
                    key: 'Ctrl + >',
                    label: 'Avança 10 Ano'
                }
            ];

            // Transforma a lista de teclas para o padrão JSON.
            const hotkeys = JSON.stringify({ ...hk });
            // Armazena a lista de telcas.
            uniforge.settings.set('misc.hotkeys', hotkeys);
        }
    }

    async function _verifyTables() {
        try {
            // Verifica se o banco de dados já possui parte da estrutura necessária.
            const result = await uniforge.sql.check();

            // O banco já possui parte da estrutura.
            // Não devemos reconstruí-lo indiscriminadamente.
            if (result.status) {
                // Verifica se há erros na estrutura do banco de dados.
                if (!uniforge.utils.isEmpty(result.error)) {
                    console.error(`UniForge| Estrutura incompleta: ${result.error}. Reparando banco de dados.`);
                    await uniforge.db.repareDatabase({ commit: true, onProgress: null, missingTables: result.tables })
                }
                return true;
            }

            // Primeira inicialização.
            const progressDialog = new ProgressDialog({
                title: 'Preparando o UniForge',
                message: 'Configurando o banco de dados pela primeira vez...',
                cancelable: false
            });

            uniforge.ctrls.progressDialog = progressDialog;

            try {
                await progressDialog.show(true);

                await uniforge.db.buildDatabase({
                    onProgress: async ({ value, message }) => {
                        await progressDialog.updateProgress(
                            { value },
                            message
                        );
                    }
                });

                return true;

            } catch (error) {
                throw error;

            } finally {
                progressDialog.close();
                uniforge.ctrls.progressDialog = null;
            }
        } catch (error) {
            console.error(`UniForge| Não foi possível verificar o banco de dados.`);
            throw error;
        }
    }

    async function _verifyWorldMap() {
        const mapType = await Dialogs.choose('Configuração Mapa', 'Não foi encontrado um mapa principal configurado.\n Escolha qual o tipo de mapa será usado.',
            {
                image: {
                    label: "Imagem Simples",
                    icon: "fas fa-xmark",
                    tag: 'simple'
                },
                tile: {
                    label: "Imagem Segmentada",
                    icon: "fas fa-check",
                    tag: 'tile'
                }
            }
        );

        switch (mapType) {
            case 'simple': await _buildSimpleMap(); break;
            case 'tile': await _buildTileMap(); break;
            default: throw new Error('Nenhuma opção de mapa selecionada'); break;
        }
    }

    async function _buildSimpleMap() {
        let imgData = {};

        do {
            imgData = await FilePickerDialog.configDialog(uniforge.urls.relativePath.data, { type: 'image' });
            if (!imgData) throw new Error('Nenhuma imagem selecionada para o mapa principal.');

            const buffer = await uniforge.fs.readFile(imgData.absolutePath);
            const blob = await uniforge.utils.bufferToBlob(buffer, imgData.ext);

            const data = {
                mid: uniforge.constants.leaflet.DEFAULT_MID,
                sid: 'none',
                title: 'Mapa Padrão',
                flavor: 'Mapa padrão do sistema.',
                img: blob.rawData,
                ext: blob.ext,
                isDraft: 0
            };

            const defaultMap = await uniforge.db.getMap(data.mid);
            if (!defaultMap) await uniforge.db.addMap(data);
        } while (!imgData);

        uniforge.settings.set('leaflet.mapType', 'simple');
        uniforge.settings.set('leaflet.mainMap', imgData.path);
    }

    async function _buildTileMap() {
        try {
            let returnedData = {};
            let baseFile, metadataFile;

            do {
                returnedData = await FilePickerDialog.configDialog(uniforge.urls.relativePath.maps, { folderSelect: FilePickerDialog.FOLDER_SELECT.full });
                if (!returnedData) uniforge.msgBox.showWarning('Nenhum diretório selecionado para o mapa principal.');

                if (returnedData.type == 'folder') {
                    const files = await uniforge.fs.listFiles(returnedData.path);
                    baseFile = files.find(file => file.name.includes('base.'));
                    metadataFile = files.find(file => file.name === 'metadata.json');

                    if (!baseFile) {
                        uniforge.msgBox.showWarning('Diretório inválido! Nenhum arquivo base de mapa encontrado no diretório selecionado.');
                    }
                    if (!metadataFile) {
                        uniforge.msgBox.showWarning('Diretório inválido! Nenhum arquivo de metadados encontrado no diretório selecionado.');
                    }
                } else {
                    const localFolder = await uniforge.path.normalize(`${uniforge.urls.relativePath.maps}\\${returnedData.name.toLowerCase().split('.')[0]}`);
                    const outputFolder = await uniforge.path.resolve(localFolder);

                    uniforge.ctrls.progressDialog = new ProgressDialog({
                        title: "Gerando Map Tiles",
                        message: "Preparando imagem...",
                        indeterminate: true,
                        cancelable: true,
                        onCancel: async () => {
                            document.body.style.cursor = 'wait';
                            uniforge.tiler.cancel().then(() => {
                                document.body.style.cursor = 'default';
                            });
                        },
                        onComplete: () => uniforge.ctrls.progressDialog.resetProgress()
                    }, { alwaysClose: true });

                    await uniforge.ctrls.progressDialog.show(true);

                    const result = await uniforge.tiler.generateTiles(returnedData.absolutePath, { outputFolder: outputFolder, metadata: true });
                    if (result instanceof Error) {
                        throw result;
                    }

                    uniforge.ctrls.progressDialog.close();
                    returnedData.absolutePath = outputFolder;
                    returnedData.folder = localFolder;

                    baseFile = {
                        name: `base.${returnedData.ext}`,
                        ext: returnedData.ext,
                        path: await uniforge.path.normalize(`${returnedData.folder}/base.${returnedData.ext}`)
                    }
                    metadataFile = {
                        name: 'metadata.json',
                        ext: 'json',
                        path: await uniforge.path.normalize(`${returnedData.folder}/metadata.json`)
                    }
                }

            } while (!returnedData || !baseFile || !metadataFile);

            uniforge.urls.relativePath.worldMap = await uniforge.path.normalize(`${returnedData.folder}/tiles`);
            uniforge.urls.relativePath.mapOverlays = await uniforge.path.normalize(`${returnedData.folder}/overlays`);

            uniforge.settings.set('leaflet.mainMap', returnedData.folder);
            uniforge.settings.set('leaflet.mainMetadata', metadataFile.path);
            uniforge.settings.set('leaflet.mapType', 'tile');

            if (!uniforge.settings.get('leaflet.tilerOutputFolder')) {
                uniforge.settings.set('leaflet.tilerOutputFolder', uniforge.urls.relativePath.maps);
            }

            const absoluteBaseFile = await uniforge.path.resolve(baseFile.path);

            const buffer = await uniforge.fs.readFile(absoluteBaseFile);
            const blob = await uniforge.utils.bufferToBlob(buffer, baseFile.ext);

            const data = {
                mid: uniforge.constants.leaflet.DEFAULT_MID,
                sid: 'none',
                title: 'Mapa Padrão',
                flavor: 'Mapa padrão do sistema.',
                img: blob.rawData,
                ext: blob.ext,
                isDraft: 0
            };

            await uniforge.db.addMap(data);
        }
        catch (error) {
            throw error;
        }
    }

    // ------------------------------------------------------------------
    // FUNÇÕES DE CONFIGURAÇÃO
    // ------------------------------------------------------------------    

    /** 
     * Adiciona as propriedades restantes ao objeto uniforge. 
     * 
     * @async
     * @returns {Promise<void>}
    */
    async function configureGlobals() {
        const cssname = await uniforge.path.join('css/styles.css');
        const csstheme = await uniforge.path.join('css/themes.css');

        const currentVersion = await uniforge.versions.app();

        const localFonts = await uniforge.utils.getSystemFonts();

        uniforge.utils.mergeObjects(uniforge, {
            /**
             * Constantes usadas pela aplicação.
             * @type {Object}
             * @property {string} APP_NAME - O nome da aplicação.
             * @property {string} APP_VERSION - A versão atual da aplicação.
             * @property {string} CSS_NAME - O nome do arquivo CSS usado pela aplicação.
             * @property {Object} leaflet - Constantes relacionadas ao controle de mapas Leaflet.     
            */
            constants: Object.freeze({
                APP_NAME: 'UniForge',
                APP_VERSION: currentVersion,
                CSS_NAME: cssname,
                CSS_THEME: csstheme,
                leaflet: lControl.constants,
                fonts: new FontManager(localFonts),
            }),

            /**
             * Strings usadas pela aplicação.
             * @type {Object}
             * @property {string} emptyString - String vazia padrão, usada para evitar várias definições de string vazias.
            */
            defaults: Object.freeze({
                emptyString: ''
            }),

            /**
             * Instância do gerenciador de banco de dados.
             * @type {DBManager}
             */
            db: new DBManager(),

            /**
             * Instância do gerenciador de PDFs.
             * 
             * @type {PDFManager}
            */
            pdf: new PDFManager(),

            /**
             * Controles relacionados à interface do usuário.
             * 
             * @type {Object}
             * @property {Object|null} main - Controle principal.
             * @property {Object|null} draw - Controle de desenho no mapa.
             * @property {Object|null} grid - Controle de grid.
             * @property {MsgBox} msgBox - Instância do gerenciador de caixas de mensagem.
             * @property {LinkTooltip} tooltip - Instância do gerenciador de tooltips.
             */
            ctrls: {
                leaflet: null,
                msgBox: new MsgBox(6),
                tooltip: new LinkTooltip(),
                progressDialog: null,
                marker: null,
                sliders: {
                    shapeSizeSlider: null
                },
                colorPickers: {
                    fillColor: null,
                    borderColor: null
                }
            },

            /**
             * Gerenciador de configurações persistentes.
             * @type {SettingsManager}
            */
            settings: new SettingsManager(),

            /**
             * Controles relacionados à interface do usuário.
             * 
             * @type {Object|null}
             * @property {string} fillColor - Cor de Preenchimento principal.
             * @property {number} fillOpacity - A opacidade da Cor de Preenchimento.
             * @property {string} color - Cor da Borda do Elemento, se houver.
             * @property {number} opacity - A opacidade da Borda, se houver.
             * @property {number} weight - A largura (em px) da Borda do Elemento, se houver.
             * @property {string} dashArray - O espaçamento do estilo da Borda do Elemento, se hoouver.
             * @property {string} line - O estilo da Borda do Elemento, se houver.
             * @property {boolean} stroke - Flag que infica se há ou não Borda do Elemento.
            */
            style: null,

            lineageEditor: Object.freeze({
                props: {
                    nameProperty: 'name',
                    genderProperty: 'gender',
                    statusProperty: 'status',
                    countProperty: 'count'
                },
                theme: {
                    colors: {
                        femaleBadgeBackground: '#FFCBEA',
                        maleBadgeBackground: '#A2DAFF',
                        femaleBadgeText: '#7A005E',
                        maleBadgeText: '#001C76',
                        kingQueenBorder: '#FEBA00',
                        princePrincessBorder: '#679DDA',
                        civilianBorder: '#58ADA7',
                        personText: '#383838',
                        personNodeBackground: '#FFFFFF',
                        selectionStroke: '#485670',
                        counterBackground: '#485670',
                        counterBorder: '#FFFFFF',
                        counterText: '#FFFFFF',
                        link: '#686E76'
                    },
                    fonts: {
                        badgeFont: 'bold 12px Poppins',
                        birthDeathFont: '14px Poppins',
                        nameFont: '500 18px Poppins',
                        counterFont: '14px Poppins'
                    }
                },
                constants: {
                    STROKE_WIDTH: 3,
                    CORNER_ROUNDNESS: 12,
                    IMAGE_TOP_MARGIN: 20,
                    IMAGE_DIAMETER: 40
                }
            }),
            markerToolBar: Object.freeze({
                constants: {
                    colors: {
                        red: {
                            label: 'Vermelho',
                            value: [255, 0, 0]
                        },
                        blue: {
                            label: 'Azul',
                            value: [0, 0, 255]
                        },
                        green: {
                            label: 'Verde',
                            value: [0, 255, 0]
                        },
                        yellow: {
                            label: 'Amarelo',
                            value: [255, 255, 0]
                        },
                        purple: {
                            label: 'Roxo',
                            value: [128, 0, 128]
                        },
                        orange: {
                            label: 'Laranja',
                            value: [255, 165, 0]
                        },
                        black: {
                            label: 'Preto',
                            value: [0, 0, 0]
                        },
                        white: {
                            label: 'Branco',
                            value: [255, 255, 255]
                        }
                    }
                }
            }),
            shapesToolBar: Object.freeze({
                constants: {
                    lineTypes: {
                        solid: {
                            _id: 'solid',
                            _label: 'Sólida',
                            style: {
                                line: 'solid',
                                dashArray: '0, 0'
                            }
                        },
                        short_dashed: {
                            _id: 'short_dashed',
                            _label: 'Traçado Curto',
                            style: {
                                line: 'dashed',
                                dashArray: '5, 5'
                            }
                        },
                        dashed: {
                            _id: 'dashed',
                            _label: 'Traçado',
                            style: {
                                line: 'dashed',
                                dashArray: '5, 10'
                            }
                        },
                        long_dashed: {
                            _id: 'long_dashed',
                            _label: 'Traçado Longo',
                            style: {
                                line: 'dashed',
                                dashArray: '15, 20'
                            }
                        },
                    }
                }
            }),

            /**
             * Recria o conjunto de dados (Set) baseado nos dados atuais do banco de dados.
             * 
             * @async
             * @returns {Promise<void>}
            */
            rebuildDocs: _rebuildDocs,

            /**
             * Recarrega o controle do Leaflet, destruindo-o e recriando-o com base nos dados atuais.
             * 
             * @async
             * @returns {Promise<void>}
             */
            reloadLeaflet: _reloadLeaflet
        });

        // Inicializa as propriedades globais do objeto uniforge.
        await _initializeGlobals();

        // Configura os caminhos relativos usados pelo sistema.
        configurePaths();

        configureMapTiler();

        // Atalho para o Controle de Mensagens para o Usuário.
        uniforge.msgBox = uniforge.ctrls.msgBox;
        // Atalho para o Controle de Tooltips de Entradas.
        uniforge.tooltip = uniforge.ctrls.tooltip;

        // Adiciona a classe 'uniforge' ao elemento HTML principal.
        uniforge.html.classList.add('uniforge');
    }

    /**
     * Função de configuração da tela principal da aplicação.
     * 
     * @returns {void}
    */
    function configureWorkspace() {
        // Configura o corpo da aplicação.
        _configureBody();
        // Configura os sliders da aplicação.
        _configureSliders();
    }

    function configureHooks() {
        registerHook('beforeRender', async () => { await _rebuildDocs(); });
        registerHook('simpleEntryFormClosed', async () => { await _rebuildDocs(); });
        registerHook('documentsChanged', async (document) => { await _rebuildDocs(document); });

        registerHook('styleLoaded', async () => { await _loadStyle(); });
        registerHook('styleChanged', async () => { await _refreshStyle(); });
        registerHook('layerElementsUpdated', async () => { await _updateLayerControl(); });

        registerHook('layerPopupOpened', async (layer) => {
            // Impede que o Estilo do Elemento seja de um tipo não suportado.
            if (layer && (layer instanceof L.Marker)) return;

            uniforge.style = layer.options;
            await _loadStyle();
        });
    }

    /**
     * Função de configuração das URLs usadas pelo sistema, definindo os caminhos relativos e absolutos para recursos como imagens, diretórios de modelos, scripts e ícones.
     *     
     * @returns {Promise<void>}
    */
    async function configurePaths() {
        const worldMap = uniforge.settings.get('leaflet.mainMap') ?? null;

        /**
        * @description Urls padrões usadas pelo sistema.
        * 
        * @type {Object}
        * @property {string} background - Imagem utilizada como fundo das entradas da Biblioteca e das Timelines.
        * @property {string} blankImg   - Imagem padrão usada para campos de imagem vazios.
        * 
        * @property {string} models - Diretório dos Forms e Dialogs usados pelo sistema.
        * @property {string} templates - Diretório dos modelos HTML usados pelo sistema.
        * @property {string} scripts - Diretório de scripts usados pelo sistema.
        * @property {string} ui - Diretório de Imagens utilizadas pelo ui do sistema.
        * @property {string} icons - Diretório de Ícones utilizadas pelo ui do sistema.
        */
        uniforge.urls = {
            relativePath: {
                background: await uniforge.path.normalize('/ui/lib-background.png'),
                backgroundScifi: await uniforge.path.normalize('/ui/scifi-background.png'),
                backgroundNeutral: await uniforge.path.normalize('/ui/blank-image.svg'),
                blankImg: await uniforge.path.normalize('/ui/blank-image.svg'),
                worldMap: worldMap ? await uniforge.path.normalize(`/${worldMap}/tiles`) : '',
                mapOverlays: worldMap ? await uniforge.path.normalize(`/${worldMap}/overlays`) : '',
                maps: await uniforge.path.normalize('/data/maps/'),
                common: await uniforge.path.normalize('/common/'),
                models: await uniforge.path.normalize('/models/'),
                controls: await uniforge.path.normalize('/models/controls/'),
                templates: await uniforge.path.normalize('/templates/'),
                scripts: await uniforge.path.normalize('/scripts/'),
                data: await uniforge.path.normalize('/data/'),
                customCSS: await uniforge.path.normalize('/css/custom/'),
                ui: await uniforge.path.normalize('/ui/'),
                icons: await uniforge.path.normalize('/ui/icons/'),
                signs: await uniforge.path.normalize('/ui/icons/markers/signs/'),
                markers: await uniforge.path.normalize('/ui/icons/markers/'),
            },
        };
    }

    async function configureURLs() {
        uniforge.urls = uniforge.utils.mergeObjects(uniforge.urls, {

            // Urls de Imagens padrão usadas pelo sistema.
            background: await uniforge.path.join(uniforge.urls.relativePath.background),
            backgroundScifi: await uniforge.path.join(uniforge.urls.relativePath.backgroundScifi),
            backgroundNeutral: await uniforge.path.join(uniforge.urls.relativePath.backgroundNeutral),
            blankImg: await uniforge.path.join(uniforge.urls.relativePath.blankImg),

            worldMap: uniforge.urls.relativePath.worldMap ? await uniforge.path.join(uniforge.urls.relativePath.worldMap) : await uniforge.path.join(uniforge.urls.relativePath.maps),
            mapOverlays: await uniforge.path.join(uniforge.urls.relativePath.mapOverlays),

            // Urls de Diretórios usados pelo sistema.
            common: await uniforge.path.join(uniforge.urls.relativePath.common),
            models: await uniforge.path.join(uniforge.urls.relativePath.models),
            controls: await uniforge.path.join(uniforge.urls.relativePath.controls),
            templates: await uniforge.path.join(uniforge.urls.relativePath.templates),
            scripts: await uniforge.path.join(uniforge.urls.relativePath.scripts),
            data: await uniforge.path.join(uniforge.urls.relativePath.data),
            customCSS: await uniforge.path.join(uniforge.urls.relativePath.customCSS),
            ui: await uniforge.path.join(uniforge.urls.relativePath.ui),
            icons: await uniforge.path.join(uniforge.urls.relativePath.icons),
            signs: await uniforge.path.join(uniforge.urls.relativePath.signs),
            markers: await uniforge.path.join(uniforge.urls.relativePath.markers),
        });

        Object.freeze(uniforge.urls);
    }

    /**
     * Função de configuração do controle de mapas Leaflet, inicializando o controle e aplicando o estilo salvo nas configurações do sistema.
     * 
     * @async
     * @returns {Promise<void>}
     */
    async function configureLeaflet() {
        const mapType = uniforge.settings.get('leaflet.mapType');

        // Configura a URL usada para carregar o mapa do Mundo, de acordo com o tipo selecionado.
        const worldMapURL = (mapType === 'simple') ? uniforge.urls.worldMap :
            await uniforge.path.normalize(`file://${uniforge.urls.worldMap}/{z}/{x}/{y}.png`);

        // Inicializa o controle de mapas Leaflet.
        uniforge.ctrls.leaflet = lControl.init(worldMapURL);

        var style = uniforge.settings.get('leafletStyle.pathOptions') ?? uniforge.ctrls.leaflet.defaultStyle;
        // Impede que o Estilo do Elemento seja de um tipo não suportado.
        if (typeof style === 'string') style = JSON.parse(style);

        // Se o estilo tiver um ícone, ele é de um Marker e o estilo padrão será carregado.
        if (style.icon) style = uniforge.leaflet.core.defaultStyle;

        style.line = uniforge.shapesToolBar.constants.lineTypes[style.line].style.line;
        style.dashArray = uniforge.shapesToolBar.constants.lineTypes[style.line].style.dashArray;

        style.stroke = style.stroke;
        uniforge.style = style;

        await _loadStyle();
    }

    /**
     * Função de configuração do gerador de tiles do MapTiler, registrando um listener para atualizar o diálogo de progresso conforme os eventos emitidos pelo gerador.
     * 
     * @returns {void}
     */
    function configureMapTiler() {
        uniforge.tiler.emitProgress(async (data) => await updateProgressDialog(data));

        /**
         * Atualiza o dialog conforme eventos.
         * 
         * @async
         * @param {Object} data             - Informações sobre o progresso do gerador de tiles.
         * @param {string} data.type        - O tipo de evento emitido pelo gerador de tiles.
         * @param {string} data.zoom        - O nível de zoom atual.
         * @param {number} data.processed   - O número de tiles processados até o momento.
         * @param {number} data.total       - O número total de tiles a serem processados.
         * @returns 
        */
        async function updateProgressDialog(data) {
            /** @type {ProgressDialog} */
            const progressDialog = uniforge.ctrls.progressDialog;

            if (!progressDialog) return;

            if (data.type === "start") {
                progressDialog.updateMessage("Iniciando...");
                return;
            }

            if (data.type === "tile-progress") {
                progressDialog.indeterminate = false;
                progressDialog.updateProgress(data, `Gerando tiles do zoom ${data.zoom}... (${data.processed}/${data.total})`);
                return;
            }

            if (data.type === "zoom-done") {
                progressDialog.updateMessage(`Nível de zoom ${data.zoom} concluído.`);
                return;
            }

            if (data.type === "complete") {
                progressDialog.close();
                uniforge.msgBox.showInfo("Map tiles gerados com sucesso.");
                return;
            }

            if (data.type === "tiler-cancel") {
                const i = 0;
                return;
            }
        }
    }

    /**
     * Configura os elementos da Topbar de Ferramentas, incluindo o input de ano atual, o span de era temporal, os ícones de marcadores e as opções de cores.
     * 
     * @async
     * @returns {Promise<void>}
     */
    async function configureToolsBars() {
        const currentYearInput = document.getElementById('currentYear');
        const timeEraSpan = document.getElementById('timeEra');
        currentYearInput.value = uniforge.time.y.label;
        timeEraSpan.textContent = uniforge.time.era;

        const signsPath = uniforge.urls.relativePath.signs;
        const signs = await uniforge.fs.listFiles(signsPath);

        uniforge.ctrls.currentMarkerIcon = 'blue_battle.svg';

        const hasBorderSwitch = document.querySelector("#hasBorderSwitch");
        hasBorderSwitch.dataset.tooltip = "Ativar contorno.";

        const mapMarkersContainer = document.querySelector('.map-objects-container.marker div');

        const markersOptions = mapMarkersContainer.querySelector('.options.marker');
        signs.forEach(s => {
            const name = s.name.split('.')[0];
            const img = document.createElement('img');
            img.src = '.' + s.path;

            const option = createElement('a', { 'data-marker': name, 'class': 'marker-option' }, [img]);
            markersOptions.appendChild(option);
        });

        const colorOptions = mapMarkersContainer.querySelector('.options.color');
        const colors = uniforge.markerToolBar.constants.colors;
        Object.entries(colors).forEach(([key, color]) => {
            const option = createElement('a', { 'data-color': key, 'class': 'color-option' });
            option.style.backgroundColor = `rgb(${color.value.join(',')})`;

            colorOptions.appendChild(option);
        });
    }

    // ------------------------------------------------------------------
    // FUNÇÕES DE MANIPULAÇÃO DE EVENTOS
    // ------------------------------------------------------------------

    /**
     * Configura o listeners que tratam os eventos dos tabs do Menu Lateral e as rotinas de fechamento do Form.
     * 
     * @returns {void}
    */
    function activateMainListeners() {
        // Lógica de UI para o Menu Lateral
        const tabs = document.querySelectorAll('.tab');

        // Lógica de UI para o Menu de Ferramentas Superior.
        const topBar = document.getElementById('topBarContainer');
        const toggleTab = document.getElementById('toggleTab');
        // Lógica de UI para os botões do Menu de Ferramentas Superior.
        const codexBtn = document.getElementById('codexBtn');
        const timelineBtn = document.getElementById('timelineBtn');
        const tenYrsBack = document.getElementById('tenYearsBack');
        const oneYearBack = document.getElementById('yearBack');
        const oneYearFwr = document.getElementById('yearForward');
        const tenYrsFwr = document.getElementById('tenYearForward');

        const currentYearInput = document.getElementById('currentYear');

        document.addEventListener('keydown', (event) => { onKeyDown(event); });

        toggleTab.addEventListener('click', (event) => { onToggleTopBarClick(event); });

        codexBtn.addEventListener('click', (event) => { onTopbarButtonClick(event); });
        timelineBtn.addEventListener('click', (event) => { onTopbarButtonClick(event); });

        tenYrsBack.addEventListener('click', (event) => { onChangeTime(event, -10); });
        oneYearBack.addEventListener('click', (event) => { onChangeTime(event, -1); });
        oneYearFwr.addEventListener('click', (event) => { onChangeTime(event, 1); });
        tenYrsFwr.addEventListener('click', (event) => { onChangeTime(event, 10); });

        currentYearInput.addEventListener('change', function (event) { onChangeTimeInput(event); });

        // Adiciona o Listener para chamar o Form correto ao clicar nos itens do menu.
        tabs.forEach(tab => {
            tab.addEventListener('click', async () => {
                tab.classList.add('disabled');
                const tabId = tab.getAttribute('data-target');
                if (tabId === 'exit') {
                    const confirmed = await Dialogs.confirm('Fechar Mundo', 'Deseja realmente fechar o Mundo atual?');
                    if (confirmed) {
                        uniforge.settings.remove('app.defaultWorld');
                        uniforge.settings.remove('misc.theme');

                        uniforge.settings.remove('leaflet.mapType');
                        uniforge.settings.remove('leaflet.mainMap');
                        uniforge.settings.remove('leaflet.mainMetadata');

                        uniforge.settings.remove('leaflet.tilerOutputFolder');

                        reloadApplication();
                    }
                }
                else _renderForm(tabId, tab);
            });
        });

        const searchLayerObjectsInput = document.querySelector("#searchLayerObjectsInput");
        searchLayerObjectsInput.addEventListener('input', (event) => { onObjectsSearchChange(event); });

        const clearLayerObjectsSearchButton = document.querySelector("#clearLayerObjectsSearchButton");
        clearLayerObjectsSearchButton.addEventListener('click', (event) => { onClearObjectsSearchClick(event); });

        const searchMarkerInput = document.querySelector("#searchMarkerInput");
        searchMarkerInput.addEventListener('input', (event) => { onMarkerSearchChange(event); });

        const clearMarkerSearchButton = document.querySelector("#clearMarkerSearchButton");
        clearMarkerSearchButton.addEventListener('click', (event) => { onClearMarkerSearchClick(event); });

        const baseOptions = document.querySelectorAll('.map-objects-panel .config-group .options a');
        baseOptions.forEach(option => {
            option.addEventListener('click', (event) => { onMarkerIconClick(event); });
        });

        const toggleTabs = document.querySelectorAll('.map-objects-container .toggle-tab');
        toggleTabs.forEach(tab => {
            tab.addEventListener('click', (event) => {
                const targetClass = tab.getAttribute('data-target');
                const targetContainer = document.querySelector(`.map-objects-container.${targetClass}`);
                if (!targetContainer) return;

                onToggleMapObjectPanelClick(event, targetContainer);
            });
        });

        const hasBorderSwitch = document.querySelector('#hasBorderSwitch');
        const hasBorderCheckbox = hasBorderSwitch.querySelector('#checkbox');

        hasBorderCheckbox.addEventListener('change', (event) => { onHasBorderSwitchChange(event); });

        const shapeSizeSliderContainer = document.querySelector('.size');
        const shapeSizeSlider = uniforge.ctrls.sliders.shapeSizeSlider = new Slider('shapeSizeSlider', shapeSizeSliderContainer, { min: 1, max: 10, value: 5, linkedLabel: 'shapeSizeSpan', labelMask: '{value}px', width: '80px' });
        shapeSizeSlider.config();
        shapeSizeSlider.addEventListener('change', (event) => { onShapeSizeSliderChange(event); });

        const shapeBorderCombo = document.getElementById('shapeBorderCombo');
        shapeBorderCombo.addEventListener('change', (event) => { onShapeBorderComboChange(event); });

        const fillColorPicker = document.getElementById('fillColorPicker');
        fillColorPicker.addEventListener('input', (event) => { onFillColorPickerChange(event); });

        const borderColorPicker = document.getElementById('borderColorPicker');
        borderColorPicker.addEventListener('input', (event) => { onBorderColorPickerChange(event); });

        // ------------------------------------------------------------------
        // FUNÇÕES DE LISTENERS
        // ------------------------------------------------------------------        

        async function onKeyDown(event) {
            const key = event.key;

            // A tecla é 'Esc'.
            if (key == 'Escape') {
                // Se uma edição no Leaflet está ativa.
                if (uniforge.active instanceof L.Marker || uniforge.active instanceof L.Path) {
                    uniforge.active = null;

                    uniforge.ctrls.leaflet.endEditMode(event);
                    return;
                }
                // Não há nenhuma tela (Formulário ou Caixa de Diálogo) aberta, independente de estar ativa ou não.
                if (!uniforge.form.isEmpty() || !uniforge.dialog.isEmpty()) return;

                // Confirme a ação.
                if (await Dialogs.confirm('Sair', 'Deseja realmente sair? Qualquer alteração não salva será perdida.')) {
                    uniforge.app.quit(); // Fecha a aplicação.
                }
            }
            else if (key == 'Enter') {
                // Se uma edição no Leaflet está ativa.
                if (uniforge.active instanceof L.Marker || uniforge.active instanceof L.Path) {
                    uniforge.active = null;

                    uniforge.ctrls.leaflet.commitLayer(event);
                    return;
                }
            }
            else if ((key == 'P' || key == 'p') && event.ctrlKey) {
                _forceCustomControlClick('drawPolygonCustom');
            }
            else if ((key == 'C' || key == 'c') && event.ctrlKey) {
                _forceCustomControlClick('drawCircleCustom');
            }
            else if ((key == 'R' || key == 'r') && event.ctrlKey) {
                _forceCustomControlClick('drawRectangleCustom');
            }
            else if ((key == 'M' || key == 'm') && event.ctrlKey) {
                _forceCustomControlClick('drawMarkerCustom');
            }
            else if (key == 'F1') {
                let active = false;
                uniforge.form.forEach((f) => {
                    active = active || f.data.type === 'codex';
                });

                if (!active) {
                    const button = document.querySelector('.topbarBtn[data-target=\'codex\']');
                    button.classList.add('disabled');

                    _renderForm(button.getAttribute('data-target'), button);
                }
            }
            else if (key == 'F2') {
                let active = false;
                uniforge.form.forEach((f) => {
                    active = active || f.data.type === 'timeline';
                });

                if (!active) {
                    const button = document.querySelector('.topbarBtn[data-target=\'timeline\']');
                    button.classList.add('disabled');

                    _renderForm(button.getAttribute('data-target'), button);
                }
            }
            else if (key == 'F9') {
                const shapeTab = document.querySelector('.map-objects-container .tab-shapes');

                if (shapeTab) {
                    shapeTab.dispatchEvent(new Event('click'));
                }
            }
            else if (key == 'F10') {
                const objectsTab = document.querySelector('.map-objects-container .tab-objects');

                if (objectsTab) {
                    objectsTab.dispatchEvent(new Event('click'));
                }
            }
            else if (key == 'F12') {
                let active = false;
                uniforge.form.forEach((f) => {
                    active = active || f.data.type === 'about';
                });

                if (!active) {
                    const aboutItem = document.querySelector('.tab.about-item');
                    aboutItem.dispatchEvent(new Event('click'));
                }
            }
            else if (key == '.') {
                if (event.ctrlKey)
                    onChangeTime(event, 10);
                else
                    onChangeTime(event, 1);
            }
            else if (key == ',') {
                if (event.ctrlKey)
                    onChangeTime(event, -10);
                else
                    onChangeTime(event, -1);
            }
        }

        function onTopbarButtonClick(event) {
            // Impedir que o clique no item desencadeie o clique fora do sidebar
            event.stopPropagation();
            const button = event.target.closest('.topbarBtn');
            button.classList.add('disabled');

            _renderForm(button.getAttribute('data-target'), button);
        }
        function onToggleTopBarClick(event) {
            event.stopPropagation();

            const toggleTab = event.target.closest('.toggle-tab');
            const topBar = document.getElementById('topBarContainer');

            topBar.classList.toggle('visible');
            toggleTab.classList.toggle('visible');
        }
        function onChangeTime(event, amount) {
            // Impedir que o clique no item desencadeie o clique fora do sidebar
            event.stopPropagation();

            _setTime(uniforge.time.y.value + amount);
        }
        function onChangeTimeInput(event) {
            var value = event.target.value;

            // Remove qualquer caractere que não tenha valor numérico
            value = value.replace(/(?!^-)[^0-9]/g, '').replace(/(?!^)-/g, '');

            // Se for um número atualize o Timer
            if (value) {
                _setTime(value);
            } else {
                event.target.value = uniforge.time.y.label;
            }
        }
        function onObjectsSearchChange(event) {
            event.stopPropagation();
            const input = event.currentTarget;
            // Padroniza e remove espaços em branco do filtro para melhorar a busca.
            const filter = input.value.trim().toLowerCase();

            // Obtém todas os items de Objetos do Mapa.
            const objectsItems = document.querySelectorAll('#mapElementsList li');
            let objectsFound = 0;

            objectsItems.forEach(item => {
                const h3 = item.querySelector('.layer-item-content .layer-item-content-body h3');
                if (h3) {
                    const title = h3.textContent.toLowerCase();
                    const titleMatch = title.toLowerCase().includes(filter);

                    // Se o filtro estiver vazio ou a opção contém o filtro, mostra a opção.
                    if (filter.isEmpty() || titleMatch) {
                        item.classList.remove('hidden');
                        objectsFound++;
                    }
                    // Senão, esconde a opção. 
                    else {
                        item.classList.add('hidden');
                    }

                    // Realce se combinar.
                    if (titleMatch) {
                        h3.innerHTML = uniforge.parser.applyHighlight(h3.textContent, filter);
                    } else {
                        uniforge.parser.removeHighlight(h3);
                    }
                }
            });

            const noObjectsFoundMessage = document.getElementById('noObjectsFoundMessage');

            if (objectsFound === 0)
                noObjectsFoundMessage.classList.remove('hidden');
            else
                noObjectsFoundMessage.classList.add('hidden');
        }
        function onMarkerSearchChange(event) {
            event.stopPropagation();
            const input = event.currentTarget;
            // Padroniza e remove espaços em branco do filtro para melhorar a busca.
            const filter = input.value.trim().toLowerCase();

            // Obtém todas as opções de marcadores.
            const markersOptions = mapMarkersContainer.querySelectorAll('.options.marker a');
            markersOptions.forEach(option => {
                // Se o filtro estiver vazio ou a opção contém o filtro, mostra a opção.
                if (filter.isEmpty() || option.dataset.marker.includes(filter)) {
                    option.classList.remove('hidden');
                }
                // Senão, esconde a opção. 
                else {
                    option.classList.add('hidden');
                }
            });
        }
        function onClearObjectsSearchClick(event) {
            event.stopPropagation();
            const input = document.querySelector('#searchLayerObjectsInput');

            // Limpa o input de busca.
            input.value = uniforge.defaults.emptyString;

            // Obtém todas os items de Objetos do Mapa.
            const objectsItems = document.querySelectorAll('#mapElementsList li');
            // Mostra todas as opções de Objetos.
            objectsItems.forEach(item => {
                item.classList.remove('hidden');
            });
        }
        function onClearMarkerSearchClick(event) {
            event.stopPropagation();
            const input = toolsSearchBar.querySelector('#searchMarkerInput');

            // Limpa o input de busca.
            input.value = uniforge.defaults.emptyString;

            // Obtém todas as opções de marcadores.
            const markersOptions = mapMarkersContainer.querySelectorAll('.options.marker a');
            // Mostra todas as opções de marcadores.
            markersOptions.forEach(option => {
                option.classList.remove('hidden');
            });
        }
        async function onMarkerIconClick(event) {
            event.stopPropagation();
            const option = event.currentTarget;

            option.classList.toggle('active');

            const options = option.parentElement.querySelectorAll('a');
            options.forEach(opt => {
                if (opt !== option) {
                    opt.classList.remove('active');
                }
            });

            const signMarker = document.querySelector('.map-objects-panel .config-group .options.marker .active');
            const colorMarker = document.querySelector('.map-objects-panel .config-group .options.color .active');

            const editCache = uniforge.leaflet.core.editCache;

            if (signMarker && colorMarker) {
                const marker = `${colorMarker.getAttribute('data-color')}_${signMarker.getAttribute('data-marker')}`;

                if (editCache && editCache.layer instanceof L.Marker) await _refreshMarkerDrawing(marker);
                else await _startMarkerDrawing(marker);
            }
            else if (uniforge.ctrls.marker) uniforge.ctrls.marker.disable();
        }
        function onToggleMapObjectPanelClick(event, container) {
            if (event && event.stopPropagation) event.stopPropagation();

            const isOpening = !container.classList.contains('active');

            // Desativa todos os painéis de objetos do mapa
            const mapObjContainers = document.querySelectorAll('.map-objects-container');
            mapObjContainers.forEach(moc => {
                moc.classList.remove('active');
            });

            if (isOpening) {
                container.classList.add('active');
            }
        }
        async function onHasBorderSwitchChange(event) {
            const stroke = event.target.checked;

            const borderSizeGroup = document.querySelector('#borderSizeGroup');

            if (uniforge.style) {
                uniforge.style.stroke = stroke;

                const borderColorPicker = document.getElementById('borderColorPicker');
                if (stroke) {
                    if (uniforge.style.color.includes('var(')) {
                        const borderColor = uniforge.style.color.replace('var(', '').replace(')', '');
                        borderColorPicker.value = computedStyle.getPropertyValue(borderColor).trim();
                    }
                    else borderColorPicker.value = uniforge.style.color;

                    borderSizeGroup.classList.remove('hidden');
                }
                else {
                    borderSizeGroup.classList.add('hidden');
                    borderColorPicker.value = '#000000';
                }

                await _refreshStyle();
            }
        }
        async function onShapeSizeSliderChange(event) {

            if (uniforge.style) {
                const size = uniforge.ctrls.sliders.shapeSizeSlider.getValueNumber();
                uniforge.style.weight = size;

                await _refreshStyle();
            }
        }
        async function onShapeBorderComboChange(event) {
            if (uniforge.style) {
                const lineTypes = uniforge.shapesToolBar.constants.lineTypes;
                const style = lineTypes[event.target.value].style;

                uniforge.style = {
                    ...uniforge.style,
                    ...style,
                }

                await _refreshStyle();
            }
        }
        async function onFillColorPickerChange(event) {
            const picker = event.target;

            if (uniforge.style) {
                uniforge.style.fillColor = picker.value;

                await _refreshStyle();
            }
        }
        async function onBorderColorPickerChange(event) {
            const picker = event.target;
            if (uniforge.style) {
                uniforge.style.color = picker.value;

                await _refreshStyle();
            }
        }
    }
}

/**
 * Recarrega completamente a tela principal do UniForge.
 *
 * @returns {void}
 */
function reloadApplication() {
    window.location.reload();
}

// ------------------------------------------------------------------
// FUNÇÕES DE CHECAGEM
// ------------------------------------------------------------------

/**
 * Verifica o estado atual da aplicação e realiza as ações necessárias para restaurar o estado salvo, caso exista.
 * 
 * @returns {void}
*/
function checkState() {
    const currentState = uniforge.state.current();
}


// ------------------------------------------------------------------
// FUNÇÕES DE LISTENERS DA APLICAÇÃO
// ------------------------------------------------------------------

/**
 * Função chamada ao fechar a aplicação, que limpa o estado salvo no localStorage caso a flag 'keep' não esteja ativa.
 * 
 * @returns {void}
*/
function onCloseApp() {
    const json = localStorage.getItem('uniforge');
    const state = JSON.parse(json);
    if (!state.keep) uniforge.state.clear();
}

/**
 * Função chamada quando o tema da aplicação é alterado, atualizando o link do arquivo CSS do tema e registrando a alteração no console.
 * 
 * @param {Event} event 
 * @returns {void}
*/
function onThemeChange(event) {
    const themeLink = document.getElementById("themeLink");
    const themePath = event.detail.path || 'css/themes.css';
    themeLink.href = themePath;

    uniforge.log.info(`Novo tema: ${event.detail.theme}`);
}

//------------------------------------------------------------------
// FUNÇÕES UTILITÁRIAS 
// ------------------------------------------------------------------

/**
 * Recria o conteúdo do corpo da aplicação, aplicando o parser de HTML para processar os elementos e atributos customizados.
 * 
 * @returns {void}
*/
function parseBody() {
    uniforge.html.innerHTML = uniforge.parser.parseHTML(uniforge.html.innerHTML, { lineTypes: uniforge.shapesToolBar.constants.lineTypes });
}

/**
 * Função para criar um elemento com classes e atributos.
 * 
 * @param {string} tag 
 * @param {Object|null} attributes 
 * @param {Array|null} children 
 * @returns 
 */
function createElement(tag, attributes = {}, children = []) {
    const element = document.createElement(tag);

    // Adiciona os atributos ao elemento.
    for (const [key, value] of Object.entries(attributes)) {
        if (key === 'class') {
            element.className = value;
        } else {
            element.setAttribute(key, value);
        }
    }

    // Adiciona os filhos ao elemento.
    children.forEach(child => {
        if (typeof child === 'string') {
            element.appendChild(document.createTextNode(child));
        } else {
            element.appendChild(child);
        }
    });

    return element;
}

function calculateZoomForTileScaleSimple(desiredTileScale) {
    const tileSize = 165; // Tile size in pixels

    // Calculate the zoom level
    const zoomLevel = Math.log2(desiredTileScale / tileSize);
    return Math.round(zoomLevel); // Return the nearest zoom level
}

/** 
 * ------------------------------------------------------------------
 * FUNÇÕES DE CONTROLE INTERNO DA PÁGINA 
 * ------------------------------------------------------------------
 * */

/**
 * Recria o conjunto de dados (Set) baseado nos dados atuais do banco de dados.
 * 
 * @param {string} [document=null] - Nome do documento que foi alterado, caso aplicável. Se não for fornecido, o conjunto de dados será reconstruído com base em todos os documentos.
 * 
 * @async
 * @returns {Promise<void>}
*/
async function _rebuildDocs(document = null) {
    const builded = uniforge.settings.get('db.builded');

    if (builded) {
        uniforge.log.info(`Recriando${document ? ` conjunto de dados (${document})` : ' TODO o conjunto de dados'}.`);
        const data = await DBDocuments.UniForgeData();
        uniforge.doc = new DBDocuments(data);

        return uniforge.doc;
    }

    return null;
}

/**
 * Recarrega completamente o mapa Leaflet utilizando
 * as configurações atualmente armazenadas no UniForge.
 *
 * @async
 * @param {string} mid - ID do mapa a ser recarregado.
 * @param {number} [epoch] - Época cujos elementos serão carregados.
 * @returns {Promise<Object>} Controlador do mapa inicializado.
*/
async function _reloadLeaflet(mid = uniforge.constants.leaflet.DEFAULT_MID, epoch = uniforge.time.y.value) {
    const map = uniforge.doc.maps.get(mid);
    if(!map) throw new Error(`O mapa com ID '${mid}' não foi encontrado.`);

    const mapURL = await uniforge.utils.blobToImage(map.img, map.ext);

    if(!mapURL) throw new Error(`Não foi possível carregar a imagem do mapa com ID '${mid}'.`);

    // Recarrega o controlador do Leaflet.
    lControl.reload(mapURL, mid, epoch);

    // Inicializa novamente o mapa e seus estilos.
    await main.configureLeaflet();

    return uniforge.ctrls.leaflet;
}

/**
 * Renderiza um formulário baseado em um ID de template
 * e o exibe na tela.
 *
 * @param {string} targetId             - O ID do formulário a ser renderizado.
 * @param {HTMLElement} [button=null]   - O elemento HTML que representa a aba do formulário.
 * @param {boolean} [showAfter=true]    - Indica se o formulário deve ser exibido imediatamente.
 * @returns {Promise<void>}             - Uma promessa que resolve quando o formulário for renderizado e exibido.
 * @throws {Error}                      - Se ocorrer um erro ao renderizar o formulário.
 */
async function _renderForm(targetId, button = null, showAfter = true) {
    try {
        const form = new uniforge.forms[targetId]();
        if (!form)
            throw new Error(`O template para o formulário '${targetId}' não foi encontrado.`);

        if (showAfter) await form.show(true);

    } catch (error) {
        uniforge.msgBox.showError(error.message);
        if (button) button.classList.remove('disabled');
    }
}

/**
 * Renderiza um formulário baseado em um ID de template
 * e o exibe na tela.
 *
 * @param {string} targetId             - O ID do formulário a ser renderizado.
 * @param {boolean} [showAfter=true]    - Indica se o formulário deve ser exibido imediatamente.
 * @returns {Promise<void>}             - Uma promessa que resolve quando o formulário for renderizado e exibido.
 * @throws {Error}                      - Se ocorrer um erro ao renderizar o formulário.
 */
async function _recoverForm(form) {
    try {
        if (!form) throw new Error(`O formulário '${form}' não foi encontrado.`);
        await form.show(true);
    } catch (error) {
        uniforge.msgBox.showError(error.message);
    }
}

/**
 * Inicializa as propriedades globais do sistema UniForge.
 */
async function _initializeGlobals() {
    // Inicia o gerenciador de temas.
    uniforge.theme.refresh();

    // Configura o estado inicial da aplicação, se ele ainda não foi criado.
    uniforge.state.init();

    // Inicia o gerenciador de banco de dados.
    uniforge.db.init();
}

/**
 * Configura o corpo do documento HTML principal da aplicação.
 * Esta função processa o conteúdo HTML do corpo, aplicando o parser de HTML
 * para preparar o conteúdo antes de ser exibido na tela.
 *
 * @returns {void}
 */
function _configureBody() {
    const body = uniforge.html;
    const preparedBody = uniforge.parser.parseHTML(body.innerHTML, {});
    body.innerHTML = preparedBody;
}

/**
 * Configura os sliders da aplicação, definindo seus valores iniciais e vinculando-os aos elementos correspondentes na interface do usuário.
 * Esta função é responsável por inicializar os sliders de tamanho de forma, cor e outros elementos interativos que utilizam sliders.
 *
 * @returns {void}
 */
function _configureSliders() {
    const shapeSizeSliderContainer = document.querySelector('.size');
    const shapeSizeSlider = uniforge.ctrls.sliders.shapeSizeSlider = new Slider('shapeSizeSlider', shapeSizeSliderContainer, { min: 1, max: 10, value: 5, linkedLabel: 'shapeSizeSpan', labelMask: '{value}px', width: '80px' });
}

function _setControlsVisibility(visible = true) {
    const toolsTopBar = document.getElementById('toolsTopbar');
    const menuSidebar = document.getElementById('menuSidebar');
    const layerControl = document.getElementById('layerControl');
    const mapToolsContainers = document.querySelectorAll('.map-objects-container');

    if (visible) {
        toolsTopBar.classList.remove('hidden');
        menuSidebar.classList.remove('hidden');
        layerControl.classList.remove('hidden');
        mapToolsContainers.forEach(containers => {
            containers.classList.remove('hidden');
        });
    } else {
        toolsTopBar.classList.add('hidden');
        menuSidebar.classList.add('hidden');
        layerControl.classList.add('hidden');
        mapToolsContainers.forEach(containers => {
            containers.classList.add('hidden');
        });
    }
}

async function _startMarkerDrawing(marker) {
    const map = uniforge.ctrls.leaflet.map;
    const markerURL = uniforge.urls.markers.join(`${marker}.png`);

    // O controlador de Marker já está ativo. 
    if (uniforge.ctrls.marker) uniforge.ctrls.marker.disable();

    // Ativa o controle de posicionamento de Markers.
    uniforge.ctrls.marker = uniforge.leaflet.drawer.marker(map, markerURL);
};

async function _refreshMarkerDrawing(marker) {
    const markerURL = uniforge.urls.markers.join(`${marker}.png`);
    const newStyle = uniforge.leaflet.drawStyle.factories.marker(markerURL).markerStyle.icon.options;

    const newIcon = L.icon(newStyle);
    uniforge.leaflet.editCache.layer.setIcon(newIcon);
};

async function _loadStyle() {
    const style = uniforge.style;

    const shapeSizeSlider = uniforge.ctrls.sliders.shapeSizeSlider;

    // Nenhum estilo definido, não há nada a atualizar.
    if (!style) return;
    // Nenhum slider de tamanho de forma definido, o sistema ainda não foi inicializado.
    if (!shapeSizeSlider) return;

    const hasBorderCheckbox = hasBorderSwitch.querySelector('#checkbox');
    const shapeBorderCombo = document.getElementById('shapeBorderCombo');
    const fillColorPicker = document.getElementById('fillColorPicker');
    const borderColorPicker = document.getElementById('borderColorPicker');

    hasBorderCheckbox.checked = uniforge.style.stroke;
    shapeSizeSlider.setValue(uniforge.style.weight, true);

    shapeBorderCombo.value = uniforge.style.line;
    shapeBorderCombo.dispatchEvent(new Event('change'));

    const computedStyle = getComputedStyle(document.documentElement);

    if (style.fillColor.includes('var(')) {
        const fillColor = style.fillColor.replace('var(', '').replace(')', '');
        fillColorPicker.value = computedStyle.getPropertyValue(fillColor).trim();
    }
    else fillColorPicker.value = style.fillColor;

    uniforge.ctrls.colorPickers.fillColor = fillColorPicker;

    if (style.stroke === true) {
        if (style.color.includes('var(')) {
            const borderColor = style.color.replace('var(', '').replace(')', '');
            borderColorPicker.value = computedStyle.getPropertyValue(borderColor).trim();
        }
        else borderColorPicker.value = style.color;
    }
    else borderColorPicker.value = '#000000';


    uniforge.ctrls.colorPickers.borderColor = borderColorPicker;

    await _refreshStyle();
}

async function _refreshStyle() {
    const map = uniforge.ctrls.leaflet.map;
    const style = uniforge.style;

    const shape = map.pm.Draw.getActiveShape();
    if (shape) {
        const layer = map.pm.Draw[shape]._layer;
        if (layer) {
            layer.setStyle(uniforge.style);
        }
    }

    uniforge.leaflet.drawStyle.update(map, style);
    uniforge.leaflet.drawStyle.updateTemplineStyle(map, style);

    await _refreshPreviewStyle();
}

async function _refreshPreviewStyle() {
    const preview = document.querySelector('.regular-shapes .config-group.preview .shape-canvas .shape-preview');
    if (!preview) return;

    const style = uniforge.style;
    const lineTypes = uniforge.shapesToolBar.constants.lineTypes;

    // Obtém o tipo de linha correto baseado no estado atual
    const lineStyle = style.line ? lineTypes[style.line].style.line : style.line;

    preview.style.backgroundColor = style.fillColor;

    const shapeBorderCombo = document.getElementById('shapeBorderCombo');
    const borderColorPicker = document.getElementById('borderColorPicker');

    if (style.stroke) {
        preview.style.border = `${style.weight}px ${lineStyle} ${style.color}`;
    }
    else {
        preview.style.border = 'none';
    }

    _toggleStyleSizeGroup(style.stroke);
    _toggleStyleShapeGroup(style.stroke);

    shapeBorderCombo.disabled = !style.stroke;
    borderColorPicker.disabled = !style.stroke;
}

function _toggleStyleSizeGroup(visible) {
    const borderSizeGroup = document.getElementById('borderSizeGroup');

    if (visible) borderSizeGroup.classList.remove('hidden');
    else borderSizeGroup.classList.add('hidden');

    uniforge.ctrls.sliders.shapeSizeSlider.setVisible(visible, true);
}
function _toggleStyleShapeGroup(visible) {
    const borderShapeGroup = document.getElementById('borderShapeGroup');

    if (visible) borderShapeGroup.classList.remove('hidden');
    else borderShapeGroup.classList.add('hidden');
}

function _updateLayerControl() {
    const leaflet = uniforge.ctrls.leaflet;
    if (leaflet) {
        const mapElementsList = document.querySelector('#mapElementsList');
        mapElementsList.innerHTML = ''; // Limpa a lista atual.  

        const noObjectsFoundMessage = document.getElementById('noObjectsFoundMessage');

        // Se não houver elementos, exibe a mensagem de "Nenhum objeto encontrado".
        if (leaflet.mapElements.getLayers().length === 0) {
            noObjectsFoundMessage.classList.remove('hidden');
        }
        // Caso haja elementos, gera os itens da lista de elementos do mapa.
        else {
            // Garante que a mensagem de "Nenhum objeto encontrado" esteja oculta.
            noObjectsFoundMessage.classList.add('hidden');

            // Percorre os elementos do mapa e os adiciona à lista de controle de camadas.
            leaflet.mapElements.eachLayer(async function (layer) {
                const li = document.createElement('li');
                li.id = layer._id;
                li.dataset.leafletId = layer._leaflet_id;
                li.classList.add('layer-item', 'flexrow');

                const content = document.createElement('div');
                content.classList.add('layer-item-content', 'flexrow');

                const img = document.createElement('img');
                if (!layer.source.img) {
                    img.src = uniforge.urls.blankImg;
                }
                else {
                    img.src = await uniforge.utils.blobToImage(layer.source.img);
                }

                const contentBody = document.createElement('div');
                contentBody.classList.add('layer-item-content-body', 'flexcol');

                const h3 = document.createElement('h3');
                h3.innerText = layer.source.title;

                const span = document.createElement('span');
                span.innerHTML = `<i class="${layer.source.entryType.icon}"></i> ${layer.source.entryType.title}`;

                contentBody.appendChild(h3);
                contentBody.appendChild(span);

                content.appendChild(img);
                content.appendChild(contentBody);

                const deleteButton = document.createElement('a');
                deleteButton.classList.add('layer-item-delete');
                deleteButton.innerHTML = '<i class="fa-solid fa-trash"></i>';

                deleteButton.addEventListener('click', leaflet.deleteElement);

                li.appendChild(content);
                li.appendChild(deleteButton);

                li.addEventListener('mouseover', _onLayerItemMouseOver);
                li.addEventListener('mouseleave', _onLayerItemMouseLeave)

                mapElementsList.appendChild(li);
            });
        }
    }

    function _onLayerItemMouseLeave(event) {
        event.stopPropagation();

        const layerItem = event.target.closest('.layer-item');
        const layerId = layerItem.dataset.leafletId;
        const layer = leaflet.mapElements.getLayer(layerId);

        let element;
        switch (layer.type) {
            case 'marker': {
                element = layer._icon;
            } break;
            case 'circle': {
                element = layer._path;
            } break;
            case 'polygon': {
                element = layer._path;
            } break;
            case 'rectangle': {
                element = layer._path;
            } break;
            default: {
                console.warn(`Tipo de elemento desconhecido: ${layer.type}`);
                return; // Ignora elementos com tipo desconhecido.
            }
        }

        element.classList.remove('highlight');
    }

    function _onLayerItemMouseOver(event) {
        event.stopPropagation();
        const layerItem = event.target.closest('.layer-item');
        const layerId = layerItem.dataset.leafletId;
        const layer = leaflet.mapElements.getLayer(layerId);

        let element;
        switch (layer.type) {
            case 'marker': {
                element = layer._icon;
            } break;
            case 'circle': {
                element = layer._path;
            } break;
            case 'polygon': {
                element = layer._path;
            } break;
            case 'rectangle': {
                element = layer._path;
            } break;
            default: {
                console.warn(`Tipo de elemento desconhecido: ${layer.type}`);
                return; // Ignora elementos com tipo desconhecido.
            }
        }

        element.classList.add('highlight');
    }
}

function _setTime(year) {
    const currentYearInput = document.getElementById('currentYear');
    const timeEraSpan = document.getElementById('timeEra');

    // Armazena o valor antigo do Ano.
    const oldValue = uniforge.time.y.value;

    uniforge.time.y.value = Number(year);
    // Não existe ano 0, salte ou para 1 ou para -1.
    if (uniforge.time.y.value == 0) {
        if (uniforge.time.y.value > oldValue) { // O ano está avançando.
            uniforge.time.y.value = 1;
        } else { // O ano está retroagindo.
            uniforge.time.y.value = -1;
        }
    }
    uniforge.time.y.label = (Math.abs(uniforge.time.y.value)).toString();

    // Altera a era para antes da Tríade dos Heróis (ano negativo) ou depois da Tríade (ano positivo).
    uniforge.time.era = (uniforge.time.y.value > 0 ? 'd.T.' : 'a.T.');

    currentYearInput.value = uniforge.time.y.label;
    timeEraSpan.textContent = uniforge.time.era;

    const mid = uniforge.constants.leaflet.DEFAULT_MID; // Define o ID do mapa como o mapa padrão.

    uniforge.ctrls.leaflet.loadElements(mid, uniforge.time.y.value);
}

/**
 * Força um evento de clique em um Botão Customizado do Leaflet.
 * 
 * @param {string} name   - Nome dado ao Botão Customizado do Leaflet.
 * 
 * @returns {void}
 */
function _forceCustomControlClick(name) {
    const map = uniforge.ctrls.leaflet.map;
    const toolBar = map.pm.Toolbar;

    const control = toolBar.getButtons()[name];
    if (control) {
        const button = control.buttonsDomNode.querySelector('a.leaflet-buttons-control-button');

        // Cria um objeto de evento sintético com as propriedades que sua função onClick espera
        const syntheticEvent = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window,
        });

        // Força o 'target' e 'currentTarget' a apontarem para o elemento desejado.
        Object.defineProperty(syntheticEvent, 'target', {
            value: button,
            enumerable: true,
            writable: false
        });

        Object.defineProperty(syntheticEvent, 'currentTarget', {
            value: button,
            enumerable: true,
            writable: false
        });

        control._button.onClick.call(button, syntheticEvent);
    }
}