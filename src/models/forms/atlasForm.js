import EntryForm from "./entryForm.js";
import Dialogs from "../dialogs/dialog.js";

export default class AtlasForm extends EntryForm {
    /**
     * Construtor da classe.
     * Chama o construtor da classe pai com o título 'Atlas' e configura o tipo do formulário como 'atlas'.
     * 
     * @constructor
     * @extends EntryForm
     */
    constructor() {
        super('Atlas');

        this.template = 'atlasForm'; // Define o template do formulário.

        this.type = 'maps'; // Define o tipo do formulário.

        /** @inheritdoc */
        this.dataSource = 'maps'; // Define a fonte de dados do formulário.

        this.hasFlavorEditor = false; // Indica que o formulário não possui um editor de floreio.

        this.hasCaptionEditor = true; // Indica que o formulário possui um editor de legenda.

        this.isEventForm = false; // Indica que o formulário não possui eventos.
    }

    /**
   * @overload
  * Retorna um objeto com seletores para elementos da aplicação.
  * 
  * @returns {Object} - Um objeto com as seguintes propriedades:
  *  - app: Seletor para o elemento container da aplicação.
  *  - header: Seletor para o elemento header da aplicação.
  *  - main: Seletor para o elemento main da aplicação.
  *  - close_btn: Seletor para o elemento de fechar a aplicação.
  *  - main_editor: Seletor para o principal editor Tiny MCE da aplicação.
  *  - flavor_editor: Seletor para o editor Tiny MCE de floreio da aplicação.
  *  - caption_editor: Seletor para o editor Tiny MCE de legenda da aplicação.
  *  - event_editor: Seletor para o editor Tiny MCE de eventos da aplicação.
  */
    get query() {
        const query = {
            caption_editor: `CaptionEditor-${this.uuid}`,
        }
        return uniforge.utils.mergeObjects(super.query, query);
    }

    get captionEditor() {
        const editor = tinymce.get(this.query.caption_editor);
        return editor ? editor : null;
    }

    /**
   * Define o conteúdo do editor de floreio.
   * @param {string} content - O conteúdo a ser definido.
   */
    set captionEditor(content) {
        if (this.captionEditor && content !== undefined) {
            if (!content.isEmpty() && !(typeof content === 'string')) throw new TypeError('O conteúdo deve ser uma string.');

            content = content ?? ''; // Se o conteúdo for nulo, faça o conteúdo vazio.
            this.captionEditor.setContent(content);
        }
    }

    /**
    * Obtém os dados unificados necessários para o funcionamento do formulário.
    * @implements Implemente um método filho para as especificidades de cada formulário.
    * @async
    * @returns {object}  - Objeto de dados unificado.
    */
    async prepareData() {
        // Informa ao formulário atual o seu tipo.
        this.data.type = this.type;

        return await super.prepareData();
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // CONFIGURAÇÕES
    /**
    * Configura o conteúdo do formulário associado à instância.
    * Este método sobrescreve a implementação da classe pai e adiciona configurações específicas.
    * 
    * @override
    * @param {HTMLElement} form - O elemento que representa o formulário a ser configurado.
    */
    async configureContent(form) {
        // Chama o método de configuração da classe pai para configurar o formulário base.
        await super.configureContent(form);

        this.configureCaptionTinyMCE();

        // Atribui o estado padrão aos controles do formulário.
        this.controlStates(this.states.default);
    }

    /**
    * Configura o editor TinyMCE para o texto de legenda do Mapa.
    * 
    * @async
    */
    async configureCaptionTinyMCE() {
        if (this.captionEditor) {
            tinymce.remove(this.query.caption_editor);
        } else {
            // Trata o id do container do editor, inserindo o uuid do formulário.
            const div = this.querySelector('#captionEditor');
            if (!div) return;

            div.id = this.query.caption_editor;
        }

        const options = uniforge.utils.mergeObjects(uniforge.tinymce.options.simple, {
            content_css: [uniforge.constants.CSS_THEME, uniforge.constants.CSS_NAME],
            selector: `div#${this.query.caption_editor}`,
            placeholder: "Texto de legenda...",
            setup: (editor) => { uniforge.tinymce.setupInlineTinyMCE(editor); }
        });

        await tinymce.init(options); ''
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // LISTENERS

    /**
    * Configura ouvintes de eventos básicos para o formulário.
    * @inheritdoc
    */
    activateListeners() {
        super.activateListeners();

        const loadButton = this.querySelector('#loadButton');
        loadButton.addEventListener('click', (event) => this.onLoadClick(event));
    }

    /**
        * Trata o evento de registro de uma nova entrada.
        * @param {Event} event - Evento de clique no botão de Salvar.
        */
    async onSaveClick(event) {
        event.stopPropagation();

        const item = this.selection.item;
        this.isUpdate = (item ? true : false);

        try {
            const title = (this.isUpdate ? 'Atualizar' : 'Registrar');
            let dialogMessage = `Deseja ${title.toLowerCase()} o mapa?`;

            if (await Dialogs.confirm(title, dialogMessage)) {
                const imgInput = this.querySelector('#hiddenFileInput');
                const titleInput = this.querySelector('#titleInput');
                const draftSwitch = this.querySelector('#isDraftSwitch');
                const draftCheckbox = draftSwitch.querySelector('#checkbox');

                const data = {
                    title: titleInput.value,
                    isDraft: Number(draftCheckbox.checked),
                };

                // Se uma imagem foi informada, prepare-a para o banco de dados.
                uniforge.utils.mergeObjects(data, this.selectedImg);

                // Inicia a transação de salvamento.
                await uniforge.db.beginTransaction();

                const headerInfo = this.querySelector('.header-info');
                const entryType = this.querySelector('#entryType');

                uniforge.utils.mergeObjects(data, {
                    mid: this.id ?? null,
                    sid: headerInfo.dataset.sid ?? null,
                    flavor: this.captionEditor.getContent() ?? ''
                });

                const validation = uniforge.db.validateMap(data);

                if (validation !== '') {
                    this.msgBox.showWarning(validation);
                    await uniforge.db.rollbackTransaction();
                    return;
                }

                // Verifica se o item já existe no banco de dados.
                if (this.isUpdate) await this._updateMap(data);
                else await this._addMap(data);

                // Finaliza a transação de salvamento.
                await uniforge.db.commitTransaction();
                await this.refresh();
            }
        } catch (error) {
            this.msgBox.showError(error.message, error);

            // Faz rollback em caso de erro no processo de salvamento.
            await uniforge.db.rollbackTransaction(error);
        }
    }

    /**
    * Trata o evento de carregar o mapa para o Leaflet.
    * @interface
    * @param {Event} event      - Evento de clique no botão de Carregar Mapa.
    * @param {Object} data      - Dados do mapa.
    * @param {Object} options   - Opções de carregamento do mapa.
    */
    async onLoadClick(event) {
        event.stopPropagation();

        const data = this.document;

        const confirmed = await Dialogs.confirm('Deseja carregar o mapa no Leaflet?');
        if (confirmed) {
            uniforge.settings.set('leaflet.mapType', 'simple');
            await uniforge.reloadLeaflet(data.mid, uniforge.time.y.value);
        }
    }
    /**
   * Gerencia cliques duplos em itens de entrada.
   * @interface
   * @param {MouseEvent} event  - O evento de clique duplo. 
   */
    async onEntryItemDoubleClick(event) {
        await super.onEntryItemDoubleClick(event);
        const map = this.document;

        if (map) {
            this.captionEditor.setContent(map.flavor);
        }
    }

    /**
     * Adiciona uma nova entrada no banco de dados e atualiza a lista de eventos associados.
     * 
     * @async
     * @param {Object} data - Dados da entrada a ser adicionada.
     * @param {string} [data.sid] - ID da seção associada à entrada.     
     * @param {string} [data.title] - Título da entrada.
     * @param {string} [data.flavor] - Texto de descrição ou sabor.     
     * @param {string|Buffer} [data.rawData] - Dados binários da imagem associada, opcional.
     * @param {string} [data.ext='jpeg'] - Extensão da imagem, padrão é 'jpeg'.
     * @param {boolean} [data.isDraft] - Indica se a entrada é um rascunho.
     * 
     * @returns {Promise<void>} - Não retorna valor, mas exibe uma mensagem de sucesso ao concluir.
    */
    async _addMap(data) {
        let result = await this.db.addMap(data);
        data.mid = result.addedId;

        this.msgBox.showInfo('Mapa criado com sucesso.');
    }

    /**
         * Atualiza um mapa no banco de dados com base nos dados fornecidos.
         * 
         * @param {Object} data                     - Dados do mapa a serem atualizados.
         * @param {string} data.mid                 - ID do mapa a ser atualizado.
         * @param {string} data.sid                 - ID da seção associada ao mapa.
         * @param {string} data.title               - Título do mapa.
         * @param {string} data.flavor              - Texto de descrição ou sabor.
         * @param {string|Buffer} [data.rawData]    - Dados binários da imagem associada (opcional).
         * @param {string} [data.ext='jpeg']        - Extensão da imagem, padrão é 'jpeg'.
         * @param {boolean} data.isDraft            - Indica se a entrada é um rascunho.
         * 
         * @returns {Promise<Object>} - Resultado da execução do comando de atualização.
         */
    async _updateMap(data) {
        await this.db.updateMap(data);

        this.msgBox.showInfo('Mapa atualizado com sucesso.');
    }
}