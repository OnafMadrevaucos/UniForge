/**@module uniforge */
import * as primitives from './primitives/module.mjs';

import * as utilsEsm from './utils/module.mjs';
import * as parserEsm from './parsers/module.mjs';
import * as leafletEsm from './leaflet/module.mjs';

import ArticleForm from '../models/forms/articleForm.js';
import AboutForm from '../models/forms/aboutForm.js';

import AtlasForm from "../models/forms/atlasForm.js";
import CalendarForm from "../models/forms/calendarForm.js";
import ChapterForm from "../models/forms/chapterForm.js";
import EntityForm from "../models/forms/entityForm.js";
import HistoryForm from '../models/forms/historyForm.js';
import PoliticsForm from "../models/forms/politicsForm.js";
import EconomyForm from '../models/forms/economyForm.js';
import MilitaryForm from '../models/forms/militaryForm.js';
import IdeologyForm from '../models/forms/ideologyForm.js';

import SettingsForm from "../models/forms/settingsForm.js";
import CodexForm from "../models/forms/codexForm.js";
import TimelineForm from "../models/forms/timelineForm.js";
import { APP_STATES } from './utils/state.mjs';
import { core } from './leaflet/module.mjs';
import { applyHighlight, generateFolderlistHTML } from './utils/html.mjs';

import BaseForm from '../models/forms/baseForm.js';
import BaseDialog from '../models/dialogs/baseDialog.js';

'use strict';

globalThis.store = new WeakMap(); // WeakMap para armazenar os dados de imagens associados aos elementos.

const utils = {
    associateData: utilsEsm.images.associateData,
    getAsociatedData: utilsEsm.images.getAsociatedData,
    blobToImage: utilsEsm.images.blobToImage,
    imageToBlob: utilsEsm.images.imageToBlob,
    bufferToBlob: utilsEsm.images.bufferToBlob,
    bufferToImage: utilsEsm.images.bufferToImage,
    removeImage: utilsEsm.images.removeImage,
    deepClone: utilsEsm.collection.deepClone,
    duplicate: utilsEsm.collection.duplicate,
    diffObject: utilsEsm.collection.diffObject,
    objectsEqual: utilsEsm.collection.objectsEqual,
    mergeObjects: utilsEsm.collection.mergeObjects,
    setProperty: utilsEsm.collection.setProperty,
    getProperty: utilsEsm.collection.getProperty,
    hasProperty: utilsEsm.collection.hasProperty,
    getType: utilsEsm.collection.getType,
    randomID: utilsEsm.random.randomID,
    randomString: utilsEsm.random.generateRandomString,
    randomNumber: utilsEsm.random.generateRandomNumber,
    loremIpsum: utilsEsm.helpers.loremIpsum,
    loadTemplate: utilsEsm.html.loadTemplate,
    isEmpty: utilsEsm.helpers.isEmpty,
    timeSince: utilsEsm.helpers.timeSince,
    getFontAwesomeIcons: utilsEsm.helpers.getFontAwesomeIcons,
    formatFileSize: utilsEsm.helpers.formatFileSize,
    getSystemFonts: utilsEsm.helpers.getSystemFonts,
    parallelFor: utilsEsm.helpers.parallelFor
};

const parser = {
    parseHTML: parserEsm.html.parseHTML,
    parseCssToJson: parserEsm.css.parseCssToJson,

    generateList: utilsEsm.html.generateListHTML,
    generateFolderlist: utilsEsm.html.generateFolderlistHTML,
    generateItemList: utilsEsm.html.generateListItemHTML,
    generateFolderItem: utilsEsm.html.generateFolderItemHTML,
    generateEmptyItem: utilsEsm.html.generateEmptyListHTML,

    applyHighlight: utilsEsm.html.applyHighlight,
    removeHighlight: utilsEsm.html.removeHighlight
}

const tinymce = {
    setupTinyMCE: utilsEsm.tmce.setupTinyMCE,
    setupChapterTinyMCE: utilsEsm.tmce.setupChapterTinyMCE,
    setupInlineTinyMCE: utilsEsm.tmce.setupInlineTinyMCE,
    options: Object.freeze({ ...utilsEsm.tmce.options })
}

const leaflet = {
    core: leafletEsm.core,
    drawer: leafletEsm.utils.default.drawer,
    drawStyle: {
        factories: leafletEsm.utils.default.options,
        ...leafletEsm.utils.default.drawStyle
    },
    iconMap: leafletEsm.utils.iconMap,
}

const state = {
    APP_STATES: utilsEsm.state.APP_STATES,
    FORM_STATES: utilsEsm.state.FORM_STATES,

    init: utilsEsm.state.initState,
    save: utilsEsm.state.saveState,
    current: utilsEsm.state.currentState,
    update: utilsEsm.state.updateState,
    clear: utilsEsm.state.clearState
}

console.log('UniForge | Gerando variável global \'uniforge\'...');
// Constante Global
/**
* Objeto global `uniforge` que armazena configurações e instâncias relacionadas à aplicação,
* incluindo configurações do mapa, controles, propriedades de navegação e utilitários.
* 
* @namespace uniforge
*/

globalThis.uniforge = {
    /**
    * Referência às versões do UniForge.
    * 
    * @type {Object}
    */
    versions: window.versions,

    /**
    * Referência ao corpo do documento HTML.
    * 
    * @type {HTMLElement}
    */
    html: document.body,

    /**
    * Ferramentas da Aplicação.
    * @type {Object}
    */
    app: window.app,

    /**
    * Ferramentas de controle universal de Diretórios.
    * @type {Object}
    */
    path: window.path,

    /**
    * Ferramentas de controle universal de PDF.
    * @type {Object}
    */
    pdfCtrl: window.pdfCtrl,

    /**
    * Ferramentas de manipulação de Arquivos.
    * @type {Object}
    */
    fs: window.fs,

    /**
    * Ferramentas de manipulação de Arquivos e Regras CSS.
    * @type {Object}
    */
    css: window.css,

    /**
    * Instância de SQL usada pela aplicação.
    * @type {Object}
    */
    sql: window.sql,

    /**
    * Instância de Map Tiler usada pela aplicação.
    * @type {NodeTiler}
    */
    tiler: window.tiler,

    /**
     * Instância de Templates de Handlebars usada pela aplicação.
     * @type {Object}
     
    templates: window.templates,
    */

    /**
     * Instância de Crypto usada pela aplicação.
     * @type {Object}
     */
    crypto: window.crypto,

    /**
    * Cria uma WeakMap para armazenar arquivos maiores.
    * @type {WeakMap}
    * */
    store: store,

    /**
    * Instância do conversor de CSS usada pela aplicação.
    * @type {Object}
    */
    cssConverter: window.cssConverter,

    /**
    * Instância de funções auxiliares gerais.
    * 
    * @type {Utils}
    */
    utils: Object.freeze(utils),

    /**
    * Rotinas de gerenciamento do Estado da Aplicação.
    * @type {Utils.State}
    */
    state: state,

    /**
    * Instância de funções auxiliares de manipulação de código HTML e CSS.
    * 
    * @type {Parser}
    */
    parser: Object.freeze(parser),

    /**
    * Instância de funções auxiliares de manipulação de editores TinyMCE.
    * 
    * @type {Object}
    */
    tinymce: Object.freeze({ ...tinymce }),

    /**
    * Instância de funções auxiliares de manipulação de mapas da ferramenta Leaflet.
    * 
    * @type {Leaflet}
    */
    leaflet: Object.freeze({
        drawer: leaflet.drawer,
        drawStyle: leaflet.drawStyle
    }),

    /**
    * Instância de gerenciamento das tooltips usada pela aplicação.
    * 
    * @property {Utils.Tooltip} misc    - Tooltip genérica usada por qualquer HTMLElement indicado.
    * @property {LinkTooltip} link      - Tooltip específica para os links das Entradas no Códex.    
    * 
    * @type {Object}
    */
    tooltips: {
        misc: utilsEsm.tooltip,
        link: null
    },

    /**
    * Propriedade de gerenciamento dos temas usados pela aplicação.
    * 
    * @type {Utils.Tooltip}
    */
    theme: {
        /**
         * Atualiza o tema visual da aplicação.
         *
         * @param {string|null} theme - Identificador do tema que será aplicado.
         * @param {string|null} path  - Indica o diretório do arquivo CSS do tema.
         * @returns {void} Não retorna nenhum valor.
         */
        refresh(theme = null, path = null) {
            // Se não for fornecido um tema, tenta obter-o do armazenamento local.
            if (theme === null && path === null) {
                theme = localStorage.getItem('misc.theme', theme) || 'theme-neutral';
                path = localStorage.getItem('misc.themePath', path) || 'css/themes.css';
            } else {
                localStorage.setItem('misc.theme', theme);
                localStorage.setItem('misc.themePath', path);
            }

            if (theme === null || path === null) throw new Error('Nenhum tema foi fornecido.');

            document.documentElement.setAttribute('data-theme', theme);

            window.dispatchEvent(
                new CustomEvent('themechange', {
                    detail: { theme, path }
                })
            );
        },

        /**
         * Obtém todas as propriedades CSS declaradas para um determinado seletor.
         *
         * @param {string} selector - O seletor CSS que será pesquisado.
         * @returns {Object.<string, string>} Um objeto contendo todas as propriedades CSS encontradas para o seletor informado.
        */
        get current() {
            const selector = document.documentElement.getAttribute('data-theme');

            /** @type {Object.<string, string>} */
            const rules = {};

            for (const stylesheet of document.styleSheets) {
                try {
                    for (const rule of stylesheet.cssRules) {
                        if (
                            rule instanceof CSSStyleRule &&
                            rule.selectorText.includes(selector)
                        ) {
                            for (const property of rule.style) {
                                if (!property.includes('--')) continue;

                                rules[property] = rule.style
                                    .getPropertyValue(property)
                                    .trim();
                            }
                        }
                    }
                } catch (error) {
                    console.warn(
                        `Não foi possível acessar as regras da folha de estilo '${stylesheet.href}'.`,
                        error
                    );
                }
            }

            return rules;
        }
    },

    /**
    * Classes de Forms usadas pela aplicação discriminadas por identificador.
    * 
    * @type {Forms}
    */
    forms: Object.freeze({
        about: AboutForm,
        article: ArticleForm,
        maps: AtlasForm,
        calendar: CalendarForm,
        chapter: ChapterForm,
        entity: EntityForm,
        history: HistoryForm,
        politics: PoliticsForm,
        economy: EconomyForm,
        military: MilitaryForm,
        ideologies: IdeologyForm,
        settings: SettingsForm,
        codex: CodexForm,
        timeline: TimelineForm
    }),

    /**
    * Referência ao conjunto de formulários abertos, utilizado em várias partes da aplicação.
    * 
    * @type {Set<BaseForm>}
    */
    form: new Set(),

    /**
    * Referência ao conjunto de diálogos abertos, utilizado em várias partes da aplicação.
    * 
    * @type {Set<BaseDialog>}
    */
    dialog: new Set(),

    /**
    * Referência à tela (Formulário ou Caixa de Diálogo) que está sendo ativamente usada pelo usuário, utilizado em várias partes da aplicação.
    * 
    * @type {Application|null}
    */
    active: null,

    /**
    * LatLng onde o último clique no mapa ocorreu.
    * 
    * @type {L.LatLng|null}
    */
    clickLatLang: null,

    /**
     * Camada de sobreposição do mapa.
     * 
     * @type {Object|null}
     */
    mapOverlay: null,

    /**
    * Informações relacionadas ao tempo (como o valor do ano e a era).
    * 
    * @type {Object}
    * @property {Object} y - Objeto com valor e label do ano.
    * @property {string} era - A era representada (por exemplo, 'd.T.').
    */
    time: {
        y: {
            value: 1,
            label: '1'
        },
        era: 'd.T.'
    },

    /**
     * Rotinas de registro padronizado de registro de logs do Sistema.
    */
    log: {
        info: (message) => {
            window.app.log(message);
            console.log(`UniForge | ${message}`);
        },
        warn: (message, err) => {
            window.app.log(message, err);
            console.warn(`UniForge | ${message}\n${err.message}`);
        },
        error: (message, err) => {
            window.app.log(message, err);
            console.error(`UniForge | ${message}\n${err.message}`);
        },
    }
};