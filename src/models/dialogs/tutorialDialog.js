import BaseDialog from "./baseDialog.js";

export default class TutorialDialog extends BaseDialog {
    constructor(dialogData = {}, options = {}) {
        super(dialogData, uniforge.utils.mergeObjects(options, {
            height: '700px',
            width: '950px'
        }));

        this.sourceId = options?.id ?? null;

        this.sourceType = options?.type ?? null;        

        this.template = 'tutorialDialog'; // Define o template do diálog.
    }

    get activeButton() {
        return this.querySelector('.tabs-options button.selected');
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // PREPARAÇÃO DE DADOS

    /**
     * Prepara os dados do diálogo e configura o diálogo com os dados preparados.
     * 
     * @async
     * @inheritdoc
    */
    async prepareData() {
        this.data.images = uniforge.images.tutorial;
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // CONTROLE DE EVENTOS

    /**
    * Configura ouvintes de eventos básicos para o dialog.
    * @protected
    */
    activateListeners() {
        this.activatePagesListeners();

        this.activateSwitchListeners();

        this.activateHotkeysListeners();
    }

    /**
    * Configura os ouvidores de Eventos do menu de opções do formulário.
    */
    activatePagesListeners() {
        const pages = this.querySelector('.tabs-options');
        const buttons = pages.querySelectorAll('button');

        buttons.forEach(button => {
            button.addEventListener('click', (event) => { this.onOptionButtonClick(event); });
        });
    }

    /**
    * Configura os ouvidores de Eventos do switch de exibir novamente o Tutorial ou não.
    */
    activateSwitchListeners() {
        const dontShowTutorial = this.querySelector('#dontShowTutorial input');
        dontShowTutorial.addEventListener('change', this.onDontShowTutorialChange.bind(this));
    }

    /**
    * Configura os ouvidores de Eventos das teclas de atalho da Caixa de Diálogo.
    */
    activateHotkeysListeners() {
        this.ui.app.addEventListener('keydown', (event) => { this._onAppKeyDown(event); });

        this.hotkeys.ArrowLeft = this._onPrevPage;
        this.hotkeys.ArrowRight = this._onNextPage;
    }

    /**
    * Configura o event de click para os botões de opções do formulário.
    * @param {Event} event - O evento de click do botão.
    */
    onOptionButtonClick(event) {
        event.stopPropagation();
        const options = this.querySelector('.tabs-options');
        const buttons = options.querySelectorAll('button');
        buttons.forEach(button => {
            let panel = this.querySelector(`#${button.dataset.panel}`);
            button.classList.remove('selected');
            panel.classList.add('hidden');
        });

        const selectedButton = event.target.closest('button');
        selectedButton.classList.add('selected');

        const selectedPanel = this.querySelector(`#${selectedButton.dataset.panel}`);
        this._onPanelSelect(selectedPanel);
    }

    onDontShowTutorialChange(event) {
        event.stopPropagation();
        const checkbox = event.target;

        this.result = checkbox.checked;
    }

    _onPrevPage(event) {
        event.stopPropagation();
        if(!this.activeButton || !this.activeButton.dataset.prev) return;

        const prevButton = this.querySelector(`#${this.activeButton.dataset.prev}`);
        prevButton.dispatchEvent(new Event('click'));
    }
    _onNextPage(event) {
       event.stopPropagation();
        if(!this.activeButton || !this.activeButton.dataset.next) return;

        const nextButton = this.querySelector(`#${this.activeButton.dataset.next}`);
        nextButton.dispatchEvent(new Event('click'));
    }

    /**
    * Configura o conteúdo da opção selecionada.
    * @param {HTMLElement} panel - O elemento que representa o panel carregado.
    */
    _onPanelSelect(panel) {
        panel.classList.remove('hidden');
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // CONFIGURAÇÃO EXTERNA DA CAIXA DE DIÁLOGO

    static async configDialog() {
        const options = { alwaysOnTop: true, draggable: false, lockScreen: true };

        // Cria uma referência para a resolução da Promise.
        let resolveDialog;

        const resultPromise = new Promise((resolve) => {
            resolveDialog = resolve;
        });

        const dialogData = {
            title: 'Introdução ao UniForge!',
            buttons: {
                close: {
                    label: "Fechar",
                    icon: "fas fa-xmark",
                    callback: () => {
                        resolveDialog(dialog.result);
                        return true;
                    }
                },
            },
            abort: () => resolveDialog(null)
        };

        const dialog = new this(dialogData, options);
        await dialog.show(true);

        // Aguarda a resolução após uma interação com o diálogo.
        return resultPromise;
    }
}