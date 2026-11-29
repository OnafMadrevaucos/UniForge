import BaseDialog from "./baseDialog.js";

export default class TutorialDialog extends BaseDialog {
    constructor(dialogData = {}, options = {}) {
        super(dialogData, uniforge.utils.mergeObjects(options, {
            height: '500px',
            width: '800px'
        }));

        this.sourceId = options?.id ?? null;

        this.sourceType = options?.type ?? null;

        this.template = 'tutorialDialog'; // Define o template do diálog.
    }

    /* ---------------------------------------------------------------------------------------------------------------- */
    // CONTROLE DE EVENTOS

    /**
    * Configura ouvintes de eventos básicos para o dialog.
    * @protected
    */
    activateListeners() {
        this.activateOptionsListeners();

        const dontShowTutorial = this.querySelector('#dontShowTutorial input');
        dontShowTutorial.addEventListener('change', this.onDontShowTutorialChange.bind(this));
    }

    /**
    * Configura os ouvidores de Eventos do menu de opções do formulário.
    */
    activateOptionsListeners() {
        const options = this.querySelector('.tabs-options');
        const buttons = options.querySelectorAll('button');

        buttons.forEach(button => {
            button.addEventListener('click', (event) => { this.onOptionButtonClick(event); });
        });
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