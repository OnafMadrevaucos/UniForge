import EntryEvent from "../common/documents/event.mjs";
import { registerHook, triggerHook } from "../scripts/hooks.js";
import DBDocuments from "./dbDocuments.js";

export default class DBManager {
    constructor() {
        this.storedProcedures = {
            create: {
                createCalendarTable: () => this.createCalendarTable(),
                createMonthsTable: () => this.createMonthsTable(),
                createDaysTable: () => this.createDaysTable(),
                createEntryTypeTable: () => this.createEntryTypeTable(),
                createRelevanceTable: () => this.createRelevanceTable(),
                createWorldsTable: () => this.createWorldsTable(),
                createChapterTable: () => this.createChapterTable(),
                createSectionTable: () => this.createSectionTable(),
                createEntryTable: () => this.createEntryTable(),
                createEventTable: () => this.createEventTable(),
                createLineageTreeTable: () => this.createLineageTreeTable(),
                createLineageTypeTable: () => this.createLineageTypeTable(),
                createLineageTreeEntriesTable: () => this.createLineageTreeEntriesTable(),
                createMapTable: () => this.createMapTable(),
                createMapElementsTable: () => this.createMapElementsTable(),
                createTimelineTable: () => this.createTimelineTable(),
                createTimelineEventsTable: () => this.createTimelineEventsTable(),
                createTextImagesTable: () => this.createTextImagesTable(),
                createSettingsTable: () => this.createSettingsTable()
            },
            populate: {
                populateTomeTable: () => this.populateTomeTable(),
                populateEntryTypeTable: () => this.populateEntryTypeTable(),
                populateRelevanceTable: () => this.populateRelevanceTable(),
                populateSettingsTable: () => this.populateSettingsTable(),
                populateCalendarsTable: () => this.populateCalendarsTable(),
                populateMonthsTable: () => this.populateMonthsTable(),
                populateDaysTable: () => this.populateDaysTable(),
            },
            delete: {
                deleteCalendarTable: () => this.deleteCalendarTable(),
                deleteMonthsTable: () => this.deleteMonthsTable(),
                deleteDaysTable: () => this.deleteDaysTable(),
                deleteEntryTypeTable: () => this.deleteEntryTypeTable(),
                deleteRelevanceTable: () => this.deleteRelevanceTable(),
                deleteWorldsTable: () => this.deleteWorldsTable(),
                deleteChapterTable: () => this.deleteChapterTable(),
                deleteSectionTable: () => this.deleteSectionTable(),
                deleteEntryTable: () => this.deleteEntryTable(),
                deleteEventTable: () => this.deleteEventTable(),
                deleteLineageTreeTable: () => this.deleteLineageTreeTable(),
                deleteLineageTypeTable: () => this.deleteLineageTypeTable(),
                deleteLineageTreeEntriesTable: () => this.deleteLineageTreeEntriesTable(),
                deleteMapTable: () => this.deleteMapTable(),
                deleteMapElementsTable: () => this.deleteMapElementsTable(),
                deleteTimelineTable: () => this.deleteTimelineTable(),
                deleteTimelineEventsTable: () => this.deleteTimelineEventsTable(),
                deleteTextImagesTable: () => this.deleteTextImagesTable(),
                deleteSettingsTable: () => this.deleteSettingsTable()
            }
        };
    }

    #state = {
        transactionStarted: false,
        results: [],
        changes: 0
    }

    get transactionStarted() {
        return this.#state.transactionStarted;
    }
    get result() {
        const results = this.#state.results;
        return results.last();
    }
    get results() {
        const results = this.#state.results;
        if (results.length > 0) {
            return this.#state.results;
        } else
            return null;
    }
    get totalCanges() {
        return this.#state.changes;
    }

    get execQuery() {
        try {
            return this.#execQuery.bind(this);
        }
        catch (error) {
            throw error;
        }
    }

    set transactionStarted(value) {
        this.#state.transactionStarted = value;
    }
    set results(value) {
        // Verifica se o valor passado é nulo ou indefinido.
        if (value === undefined || value === null) throw new Error('O valor passado não pode ser nulo ou indefinido.');

        // O valor é oriundo de uma query que realiza uma alteração no banco de dados (INSERT, UPDATE ou DELETE).
        if (!Array.isArray(value)) {
            if (!value.hasOwnProperty('changes') || !value.hasOwnProperty('lastInsertRowid'))
                throw new Error('O valor passado não é um resultado de execução de query.');
            else {
                // Adiciona o ID do último registro inserido ao resultado.
                value['addedId'] = value['lastInsertRowid'];
                this.#state.changes += value.changes;
            }
        }

        this.#state.results.push(value);
    }

    async init() {
        try {
            // Encerra qualquer transação aberta indevidamente antes de iniciar o gerenciador.
            await uniforge.sql.exec('ROLLBACK');

            console.log('UniForge | Transação aberta encerrada com sucesso.');
        } catch (error) {
            console.log('UniForge | Nenhuma transação aberta encontrada.');
        }

        this.#state = {
            transactionStarted: false,
            results: [],
            changes: 0
        }
    }

    async clear(doRollback = false) {
        // Cancela qualquer transação aberta indevidamente.
        if (doRollback) await uniforge.sql.exec('ROLLBACK');

        this.#state = {
            transactionStarted: false,
            results: [],
            changes: 0
        }
    }


    async beginTransaction() {
        try {
            if (!this.transactionStarted) {
                console.log('UniForge | Transação aberta.');
                // Inicia uma nova transação.
                await uniforge.sql.exec('BEGIN TRANSACTION');
                // Registra o início da transação.
                this.transactionStarted = true;
            } else throw new Error('Há outra transação ainda aberta.');
        } catch (error) {
            console.error('UniForge | Não foi possível abrir a transação. ', error);
            throw error;
        }
    }

    async commitTransaction() {
        try {
            if (this.transactionStarted) {
                console.log('UniForge | Transação confirmada.');
                await uniforge.sql.exec('COMMIT');

                this.transactionStarted = false;
            } else throw new Error('Nenhuma transação aberta encontrada.');
        } catch (error) {
            console.error('UniForge | Não foi possível confirmar a transação. ', error);
            throw error;
        }
    }

    async rollbackTransaction(motive = '') {
        if (this.transactionStarted) {
            console.warn(`UniForge | A transação teve de ser revertida.${motive ? ` Motivo: ${motive}` : ''}.`);
            // Reverte a transação.
            await uniforge.sql.exec('ROLLBACK');
            // Reverte o estado do gerenciador do banco de dados para o padrão.
            await this.clear();
        } else console.warn('UniForge | Nenhuma transação aberta encontrada.');
    }

    async getAllTables() {
        const query = 'SELECT name FROM sqlite_master WHERE type=\'table\' ORDER BY name';
        const rows = await uniforge.sql.query(query);

        return rows;
    }

    async deleteTable(tableName) {
        const query = `DROP TABLE IF EXISTS ${tableName}`;
        return await this.execQuery(query);
    }

    /**
     * Constrói o banco de dados executando sequencialmente
     * as operações de criação e população das tabelas.
     *
     * @param {Object} options - Opções da construção.
     * @param {boolean} options.commit - Indica se a transação deve ser confirmada ao final da construção.
     * @param {Function} options.onProgress - Callback de progresso.
     * @returns {Promise<boolean}} Resultado da construção.
    */
    async buildDatabase({ commit = true, onProgress = null } = {}) {
        const steps = [
            {
                label: 'Criando tabela de tipos de Entrada.',
                execute: () => this.createEntryTypeTable()
            },
            {
                label: 'Criando tabela de Relevâncias.',
                execute: () => this.createRelevanceTable()
            },
            {
                label: 'Criando tabela de imagens.',
                execute: () => this.createTextImagesTable()
            },
            {
                label: 'Criando tabela de Tomos.',
                execute: () => this.createTomeTable()
            },
            {
                label: 'Criando tabela de Mundos.',
                execute: () => this.createWorldsTable()
            },
            {
                label: 'Criando tabela de Capítulos.',
                execute: () => this.createChapterTable()
            },
            {
                label: 'Criando tabela de tipos de Capítulos.',
                execute: () => this.createChapterTypeTable()
            },
            {
                label: 'Criando tabela de Seções.',
                execute: () => this.createSectionTable()
            },
            {
                label: 'Criando tabela de Entradas.',
                execute: () => this.createEntryTable()
            },
            {
                label: 'Criando tabela de Eventos.',
                execute: () => this.createEventTable()
            },
            {
                label: 'Criando tabela de Linhagens.',
                execute: () => this.createLineageTreeTable()
            },
            {
                label: 'Criando tabela de tipos de Linhagens.',
                execute: () => this.createLineageTypeTable()
            },
            {
                label: 'Criando tabela de entradas de Linhagens.',
                execute: () => this.createLineageTreeEntriesTable()
            },
            {
                label: 'Criando tabela de Mapas.',
                execute: () => this.createMapTable()
            },
            {
                label: 'Criando tabela de Elementos de Mapas.',
                execute: () => this.createMapElementsTable()
            },
            {
                label: 'Criando tabela de Linhas do Tempo.',
                execute: () => this.createTimelineTable()
            },
            {
                label: 'Criando tabela de Eventos da Linha do Tempo.',
                execute: () => this.createTimelineEventsTable()
            },


            {
                label: 'Criando tabela de Calendários.',
                execute: () => this.createCalendarTable()
            },
            {
                label: 'Criando tabela de Dias dos Calendários.',
                execute: () => this.createDaysTable()
            },
            {
                label: 'Criando tabela de Meses dos Calendários.',
                execute: () => this.createMonthsTable()
            },


            {
                label: 'Populando tabela de Tomos.',
                execute: () => this.populateTomeTable()
            },
            {
                label: 'Populando tabela de tipos de Capítulos.',
                execute: () => this.populateChapterType()
            },
            {
                label: 'Populando tabela de tipos de Entradas.',
                execute: () => this.populateEntryTypeTable()
            },
            {
                label: 'Populando tabela de Relevâncias.',
                execute: () => this.populateRelevanceTable()
            }
        ];

        const total = steps.length;

        try {
            if (commit) await this.beginTransaction(); // Abre transação.

            for (let index = 0; index < total; index++) {
                const step = steps[index];

                onProgress?.({
                    value: Math.round((index / total) * 100),
                    message: step.label,
                    current: index + 1,
                    total
                });

                await step.execute();
            }

            if (commit) await this.commitTransaction(); // Comita a transação.

            await onProgress?.({
                value: 100,
                message: 'Banco de dados configurado com sucesso.',
                current: total,
                total
            });

            return true;
        } catch (error) {
            await this.rollbackTransaction(error);
            throw error;
        }
    }

    /**
     * Reconstrói o banco de dados executando sequencialmente
     * as operações de criação e população das tabelas.
     *
     * @param {Object} options - Opções da construção.
     * @param {boolean} options.commit - Indica se a transação deve ser confirmada ao final da construção.
     * @param {Function} options.onProgress - Callback de progresso.
     * @returns {Promise<boolean}} Resultado da construção.
    */
    async repareDatabase({ commit = true, onProgress = null, missingTables = [] } = {}) {
        const steps = [
            {
                label: 'Criando tabela de tipos de Entrada.',
                execute: () => this.createEntryTypeTable(false)
            },
            {
                label: 'Criando tabela de Relevâncias.',
                execute: () => this.createRelevanceTable(false)
            },
            {
                label: 'Criando tabela de imagens.',
                execute: () => this.createTextImagesTable()
            },
            {
                label: 'Criando tabela de Tomos.',
                execute: () => this.createTomeTable()
            },
            {
                label: 'Criando tabela de Mundos.',
                execute: () => this.createWorldsTable()
            },
            {
                label: 'Criando tabela de Capítulos.',
                execute: () => this.createChapterTable()
            },
            {
                label: 'Criando tabela de tipos de Capítulos.',
                execute: () => this.createChapterTypeTable()
            },
            {
                label: 'Criando tabela de Seções.',
                execute: () => this.createSectionTable()
            },
            {
                label: 'Criando tabela de Entradas.',
                execute: () => this.createEntryTable()
            },
            {
                label: 'Criando tabela de Eventos.',
                execute: () => this.createEventTable()
            },
            {
                label: 'Criando tabela de Linhagens.',
                execute: () => this.createLineageTreeTable()
            },
            {
                label: 'Criando tabela de tipos de Linhagens.',
                execute: () => this.createLineageTypeTable()
            },
            {
                label: 'Criando tabela de entradas de Linhagens.',
                execute: () => this.createLineageTreeEntriesTable()
            },
            {
                label: 'Criando tabela de Mapas.',
                execute: () => this.createMapTable()
            },
            {
                label: 'Criando tabela de Elementos de Mapas.',
                execute: () => this.createMapElementsTable()
            },
            {
                label: 'Criando tabela de Linhas do Tempo.',
                execute: () => this.createTimelineTable()
            },
            {
                label: 'Criando tabela de Eventos da Linha do Tempo.',
                execute: () => this.createTimelineEventsTable()
            },


            {
                label: 'Criando tabela de Calendários.',
                execute: () => this.createCalendarTable()
            },
            {
                label: 'Criando tabela de Dias dos Calendários.',
                execute: () => this.createDaysTable()
            },
            {
                label: 'Criando tabela de Meses dos Calendários.',
                execute: () => this.createMonthsTable()
            },


            {
                label: 'Populando tabela de Tomos.',
                execute: () => { if (missingTables.includes('tome')) this.populateTomeTable(); }
            },
            {
                label: 'Populando tabela de tipos de Capítulos.',
                execute: () => { if (missingTables.includes('chapter')) this.populateChapterType(); }
            },
            {
                label: 'Populando tabela de tipos de Entradas.',
                execute: () => { if (missingTables.includes('entryType')) this.populateEntryTypeTable(); }
            },
            {
                label: 'Populando tabela de Relevâncias.',
                execute: () => { if (missingTables.includes('relevance')) this.populateRelevanceTable(); }
            }
        ];

        const total = steps.length;

        try {
            if (commit) await this.beginTransaction(); // Abre transação.

            for (let index = 0; index < total; index++) {
                const step = steps[index];

                onProgress?.({
                    value: Math.round((index / total) * 100),
                    message: step.label,
                    current: index + 1,
                    total
                });

                await step.execute();
            }

            if (commit) await this.commitTransaction(); // Comita a transação.

            await onProgress?.({
                value: 100,
                message: 'Banco de dados configurado com sucesso.',
                current: total,
                total
            });

            return true;
        } catch (error) {
            await this.rollbackTransaction(error);
            throw error;
        }
    }

    /**
     * Reseta o banco de dados, deletando todas as tabelas e recriando-as com seus índices e constraints.
     * @returns {Promise<boolean>} - true se a operação for bem sucedida, false caso contrário.
    */
    async resetDatabase() {
        // Limpa o estado atual do gerenciador do banco de dados.
        await this.clear();

        const queires = [
            'DROP TABLE IF EXISTS _lineageTreeEntries',
            'DROP TABLE IF EXISTS _textImages',
            'DROP TABLE IF EXISTS _timelineEvent',
            'DROP TABLE IF EXISTS tome',
            'DROP TABLE IF EXISTS worlds',
            'DROP TABLE IF EXISTS chapter',
            'DROP TABLE IF EXISTS section',
            'DROP TABLE IF EXISTS entry',
            'DROP TABLE IF EXISTS event',
            'DROP TABLE IF EXISTS lineageTree',
            'DROP TABLE IF EXISTS lineageType',
            'DROP TABLE IF EXISTS map',
            'DROP TABLE IF EXISTS mapElements',
            'DROP TABLE IF EXISTS timeline',
            'DROP TABLE IF EXISTS relevance',
            'DROP TABLE IF EXISTS entryType',
            'DROP TABLE IF EXISTS settings',
            'DROP TABLE IF EXISTS calendars',
            'DROP TABLE IF EXISTS calendarsDays',
            'DROP TABLE IF EXISTS calendarsMonths'
        ];

        const totalQueries = queires.length;

        try {
            // Inicia a transação principal.
            await this.beginTransaction();

            let count = 0;

            for (let query of queires) {
                await this.execQuery(query);
                count++;

                console.log(`Tabela ${count} de ${totalQueries} deletada.`);
            }

            await this.buildDatabase({ commit: false });

            // Comita a transação.
            await this.commitTransaction();
            return true;
        } catch (error) {
            // Faz rollback em caso de erro ao popular as tabelas.
            await this.rollbackTransaction(error);
            return false;
        }
    }

    /**
     * Adiciona um novo Mundo na tabela `worlds`.
     * 
     * @param {Object} data             - Dados do Mundo a ser adicionado.
     * @param {string} data.title       - Título do Mundo.
     * @param {string} data.description - Descrição do Mundo.
     * @param {boolean} data.hasMap    - Indica se o Mundo usa Mapas ou não.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando, incluindo o ID da Seção adicionada.
    */
    async addWorld(data) {
        let query = 'INSERT INTO worlds (wid, title, description, theme, hasMap) VALUES (?,?,?,?,?);';
        const params = [];

        const wid = (!data.wid || data.wid.isEmpty()) ? this.generateID() : data.wid;

        params.push(wid);
        params.push(data.title);
        params.push(data.description);
        params.push(data.theme);
        params.push(Number(data.hasMap));

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = wid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona uma nova capítulo na tabela `chapter`.
     * 
     * @param {Object} data             - Dados do capítulo a ser adicionado.
     * @param {number} data.tome        - Número do tomo.
     * @param {string} data.title       - Título do capítulo.
     * @param {string} data.icon        - Ícone do capítulo.
     * @param {number} data.type        - Tipo do capítulo, padrão é 0.
     * @param {number} data.hasLineage  - Capítulo representa linhagem, padrão é 'false'.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando, incluindo o ID do capítulo adicionado.
    */
    async addChapter(data) {
        let query = 'INSERT INTO chapter (cid, wid, tome, title, icon, type, hasLineage) VALUES (?,?,?,?,?,?,?);';
        let params = [];

        const cid = (!data.cid || data.cid.isEmpty()) ? this.generateID() : data.cid;

        params.push(cid);
        params.push(data.wid);
        params.push(data.tome);
        params.push(data.title);
        params.push(data.icon);
        params.push(Number(data.type) ?? 0);
        params.push(Number(data.hasLineage) ?? 0);

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = cid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona uma nova Seção na tabela `section`.
     * 
     * @param {Object} data - Dados da Seção a ser adicionada.
     * @param {string} data.cid - Identificador do Capítulo a que a Seção pertence.
     * @param {string} data.title - Título da Seção.
     * @param {string} data.htmlString - String HTML a ser associada à Seção.
     * @param {boolean} data.isDraft - Indica se a Seção é um rascunho.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando, incluindo o ID da Seção adicionada.
    */
    async addSection(data) {
        let query = 'INSERT INTO section (sid, cid, title, htmlString, isDraft) VALUES (?,?,?,?,?);';
        const params = [];

        const sid = (!data.sid || data.sid.isEmpty()) ? this.generateID() : data.sid;

        params.push(sid);
        params.push(data.cid);
        params.push(data.title);
        params.push(data.htmlString);
        params.push(Number(data.isDraft));

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = sid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona uma nova entrada na tabela `entry`.
     * 
     * @param {Object} data - Dados da entrada a ser adicionada.
     * @param {string} data.sid - Identificador da categoria.
     * @param {number} data.etid - Identificador do tipo de entrada.
     * @param {string} data.title - Título da entrada.
     * @param {string} data.flavor - Texto de descrição ou sabor.
     * @param {string} data.htmlString - String HTML a ser associada à entrada.
     * @param {string|Buffer} [data.rawData] - Dados binários da imagem associada, opcional.
     * @param {string} [data.ext='jpeg'] - Extensão da imagem, padrão é 'jpeg'.
     * @param {boolean} data.isDraft - Indica se a entrada é um rascunho.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando, incluindo o ID da entrada adicionada.
    */
    async addEntry(data) {
        let query = 'INSERT INTO entry (eid, sid, etid, title, flavor, htmlString, img, ext, infoData, isDraft) VALUES (?,?,?,?,?,?,?,?,?,?);';
        let params = [];

        const eid = (!data.eid || data.eid.isEmpty()) ? this.generateID() : data.eid;

        params.push(eid);
        params.push(data.sid);
        params.push(Number(data.etid));
        params.push(data.title);
        params.push(data.flavor);
        params.push(data.htmlString);
        params.push(data.rawData ?? null);
        params.push(data.ext ?? 'jpeg');
        params.push(JSON.stringify(data.infoData) ?? null);
        params.push(Number(data.isDraft));

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = eid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona um registro na tabela `event` para armazenar um evento.
     * 
     * @param {Object} data - Dados contendo as informa es do evento.
     * @param {string} data.sid - Identificador do assunto do evento.
     * @param {string} data.etid - Identificador do tipo de evento.
     * @param {string} data.title - Título do evento.
     * @param {string} data.flavor - Sabor do evento (um texto adicional para o título do evento).
     * @param {number} data.relevance - Nível de relevância do evento.
     * @param {string} data.source - Fonte do evento (um texto que indica de onde o evento foi retirado).
     * @param {Object} data.date - Um objeto contendo informa es sobre a data do evento.
     * @param {number} data.date.start.year - Ano do início do evento.
     * @param {number} data.date.start.month - Mês do início do evento.
     * @param {number} data.date.start.day - Dia do início do evento.
     * @param {number} data.date.end.year - Ano do final do evento.
     * @param {number} data.date.end.month - Mês do final do evento.
     * @param {number} data.date.end.day - Dia do final do evento.
     * @param {boolean} data.isDraft - Seção evento é um rascunho.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando.
    */
    async addEvent(data) {
        let query = 'INSERT INTO event (evid, sid, etid, title, flavor, relevance, source, clid, s_year, s_month, s_day, e_year, e_month, e_day, isDraft) ';
        query += 'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?);';
        const params = [];

        const evid = (!data.evid || data.evid.isEmpty()) ? this.generateID() : data.evid;

        params.push(evid);
        params.push(data.sid);
        params.push(Number(data.etid));
        params.push(data.title);
        params.push(data.flavor);
        params.push(Number(data.relevance));
        params.push(data.source);
        params.push(data.clid);
        params.push(data.date.start.year);
        params.push(data.date.start.month);
        params.push(data.date.start.day);
        params.push(data.date.end?.year);
        params.push(data.date.end?.month);
        params.push(data.date.end?.day);
        params.push(Number(data.isDraft ?? false));

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = evid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona um registro na tabela `calendars` para armazenar um calendário.
     * 
     * @param {Object} data - Dados contendo as informações do calendário.
     * @param {string} data.label   - Nome do calendário.
     * @param {string} data.prefix  - Prefixo das datas deste calendário.
     * @param {string} data.suffix  - Suffixo das datas deste calendário.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando.
    */
    async addCalendar(data) {
        let query = 'INSERT INTO calendars (wid, label, prefix, suffix) ';
        query += 'VALUES (?,?,?,?);';
        const params = [];

        params.push(data.wid);
        params.push(data.label);
        params.push(data.prefix);
        params.push(data.suffix);

        const result = await this.execQuery(query, params);
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona um registro na tabela `calendarsDays` para armazenar os dias da semana de um calendário.
     * 
     * @param {Object} data - Dados contendo as informações dos dias da semana do calendário.
     * @param {number} data.clid    - Identificador do calendário.
     * @param {string} data.label   - Abreviação do nome do dia da semana.
     * @param {string} data.name    - Nome completo do dia da semana.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando.
    */
    async addCalendarDays(data) {
        let query = 'INSERT INTO calendarsDays (clid, label, name) ';
        query += 'VALUES (?,?,?);';
        const params = [];

        params.push(data.clid);
        params.push(data.label);
        params.push(data.name);

        const result = await this.execQuery(query, params);
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona um registro na tabela `calendarsMonths` para armazenar os meses de um calendário.
     * 
     * @param {Object} data - Dados contendo as informações dos meses do calendário.
     * @param {number} data.clid    - Identificador do calendário.
     * @param {string} data.label   - Nome do mês.
     * @param {number} data.size    - Tamanho (num. de dias) do mês.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando.
    */
    async addCalendarMonths(data) {
        let query = 'INSERT INTO calendarsMonths (clid, label, size) ';
        query += 'VALUES (?,?,?);';
        const params = [];

        params.push(data.clid);
        params.push(data.label);
        params.push(data.size);

        const result = await this.execQuery(query, params);
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona uma nova Árvore de Linhagem ao banco de dados.
     * @param {Object} data             - Os dados da Árvore de Linhagem a serem adicionados.
     * @param {string} data.eid         - O ID da entrada fundadora da Linhagem.
     * @param {string} data.tree        - A estrutura da Árvore de Linhagem em FamilyScript.
     * @param {boolean} data.isDraft    - Indica se a Árvore de Linhagem é um rascunho.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async addLineageTree(data) {
        let query = 'INSERT INTO lineageTree (ltid, eid, title, tree, isDraft) ';
        query += 'VALUES (?,?,?,?,?);';
        const params = [];

        const ltid = (!data.ltid || data.ltid.isEmpty()) ? this.generateID() : data.ltid;

        params.push(ltid);
        params.push(data.eid);
        params.push(data.title);
        params.push(data.tree);
        params.push(data.isDraft);

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = ltid;
        this.results = result;

        return this.result;
    }

    /**
     * Adiciona um tipo à Árvore de Linhagem.
     * @param {Object} data - Os dados do tipo de Árvore de Linhagem.
     * @param {string} data.tag - A tag do tipo de Árvore de Linhagem.
     * @param {string} data.label - O rótulo do tipo de Árvore de Linhagem.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async addLineageType(data) {
        let query = 'INSERT INTO lineageType (ltid, tag, label) ';
        query += 'VALUES (?,?,?);';
        const params = [];

        params.push(data.ltid);
        params.push(data.tag);
        params.push(data.label);

        const result = await this.execQuery(query, params);
        this.results = result;

        return this.result;
    }

    /**
     * Vincula uma nova Entrada a uma Árvore de Linhagem no banco de dados.
     * @param {Object} data             - Os dados de vinculação.
     * @param {string} data.ltid        - O ID da Árvore de Linhagem.
     * @param {string} data.eid         - O ID da entrada adicionada à Árvore de Linhagem.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async addLineageTreeEntry(data) {
        let query = 'INSERT INTO _lineageTreeEntries (ltid, eid, code, isRoot) ';
        query += 'VALUES (?,?,?,?);';
        const params = [];

        params.push(data.ltid);
        params.push(data.eid);
        params.push(data.code);
        params.push(Number(data.isRoot));

        const result = await this.execQuery(query, params);
        this.results = result;

        return this.result;
    }

    async addMap(data) {
        let query = 'INSERT INTO map (mid, sid, title, flavor, img, ext, isDraft) ';
        query += 'VALUES (?,?,?,?,?,?,?);';
        const params = [];

        const mid = (!data.mid || data.mid.isEmpty()) ? this.generateID() : data.mid;

        if(!data.img) data.img = data.rawData ?? null;

        params.push(mid);
        params.push(data.sid);
        params.push(data.title);
        params.push(data.flavor);
        params.push(data.img);
        params.push(data.ext);
        params.push(data.isDraft);

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = mid;
        this.results = result;

        return this.result;
    }

    async addMapElement(data) {
        let query = 'INSERT INTO mapElements (meid, mid, epoch, type, icon, source, points, style) ';
        query += 'VALUES (?,?,?,?,?,?,?,?);';
        const params = [];

        const meid = (!data.meid || data.meid.isEmpty()) ? this.generateID() : data.meid;

        params.push(meid);
        params.push(data.mid);
        params.push(data.epoch);
        params.push(data.type);
        params.push(data.icon);
        params.push(data.source);
        params.push(data.points);
        params.push(data.style);

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = meid;
        this.results = result;

        return this.result;
    }

    async addTimeline(data) {
        let query = 'INSERT INTO timeline (tid, title, flavor) VALUES (?,?,?);';
        let params = [];

        const tid = (!data.tid || data.tid.isEmpty()) ? this.generateID() : data.tid;

        params.push(tid);
        params.push(data.title);
        params.push(data.flavor);

        const result = await this.execQuery(query, params);
        result.lastInsertRowid = tid;
        this.results = result;

        return this.result;
    }

    async addTimelineEvent(data) {
        let query = 'INSERT INTO _timelineEvent (tid, evid) VALUES (?,?);';
        let params = [];

        params.push(data.tid);
        params.push(data.evid);

        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Adiciona um registro na tabela `_textImages` para armazenar uma imagem associada a um uuid.
     * 
     * @param {Object} data - Dados contendo o uuid e a imagem em blob.
     * @param {string} data.uuid - Identificador único da imagem.
     * @param {Object} data.data - Dados contendo a imagem em blob e sua extens o.
     * @param {string|Buffer} data.data.img - Imagem em si, pode ser um string em base64 ou um Buffer.
     * @param {string} data.data.ext - Extens o da imagem.
     * 
     * @returns {Promise<Object>} - Resultado da execu o do comando.
     */
    async addTextImages(data) {
        let query = 'INSERT INTO _textImages (uuid, raw, ext) VALUES (?,?,?);';
        const params = [];
        const blob = data.data;

        params.push(data.uuid);
        params.push(blob.raw);
        params.push(blob.ext);

        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
    * Atualiza um Mundo no banco de dados com base nos dados fornecidos.
    * 
    * @param {World} data                  - Dados do Mundo a serem atualizados.
    * @param {string} data.wid             - Identificador do Mundo.
    * @param {string} data.title           - Título do Mundo.
    * @param {string} data.description     - Descrição do Mundo.
    * @param {boolean} data.hasMap         - Indica se o Mundo utiliza Mapas ou não.
    * 
    * @returns {Promise<Object>} - Resultado da execução do comando de atualização.
   */
    async updateWorld(data) {
        const updateSet = this.buildUpdateSet([
            ['title', data.title],
            ['description', data.description],
            ['theme', data.theme],
            ['hasMap', Number(data.hasMap)],
        ]);

        let query = `UPDATE worlds SET ${updateSet} WHERE wid = ?`;
        let params = [data.wid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza uma Seção no banco de dados com base nos dados fornecidos.
     * 
     * @param {Section} data            - Dados da Seção a serem atualizados.     * 
     * @param {string} data.sid         - ID da Seção a ser atualizada.
     * @param {string} data.cid         - ID da categoria associada à Seção.
     * @param {string} data.title       - Título da Seção.
     * @param {string} data.htmlString  - String HTML a ser associada à Seção.
     * @param {boolean} data.isDraft    - Indica se a Seção é um rascunho.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando de atualização.
    */
    async updateSection(data) {
        const updateSet = this.buildUpdateSet([
            ['cid', data.cid],
            ['title', data.title],
            ['htmlString', data.htmlString],
            ['isDraft', Number(data.isDraft)],
        ]);

        let query = `UPDATE section SET ${updateSet} WHERE sid = ?`;
        let params = [data.sid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza uma Entrada no banco de dados com base nos dados fornecidos.
     * 
     * @param {Entry} data                      - Dados da Entrada a serem atualizados.
     * @param {string} data.eid                 - Identificador da Entrada.
     * @param {string} data.sid                 - ID da Seção associada à Entrada.
     * @param {string} data.etid                - ID do tipo de Entrada.
     * @param {string} data.title               - Título da Entrada.
     * @param {string} data.flavor              - Texto de descrição ou sabor.
     * @param {string} data.htmlString          - String HTML a ser associada à Entrada.
     * @param {string|Buffer} [data.rawData]    - Dados binários da imagem associada, opcional.
     * @param {string} [data.ext='jpeg']        - Extensão da imagem, padrão é 'jpeg'.
     * @param {boolean} data.isDraft            - Indica se a Entrada é um rascunho.
     * @param {string} data.eid                 - ID da Entrada a ser atualizada.
     * 
     * @returns {Promise<Object>} - Resultado da execução do comando de atualização.
    */
    async updateEntry(data) {
        const updateSet = this.buildUpdateSet([
            ['sid', data.sid],
            ['etid', data.etid],
            ['title', data.title],
            ['flavor', data.flavor],
            ['htmlString', data.htmlString],
            ['img', data.rawData],
            ['ext', data.ext],
            ['infoData', JSON.stringify(data.infoData)],
            ['isDraft', Number(data.isDraft)]
        ], { withNulls: true });

        let query = `UPDATE entry SET ${updateSet} WHERE eid = ?`;
        let params = [data.eid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza o Evento com o ID especificado.
     * @param {Object} data                     - Os dados a serem atualizados.
     * @param {string} data.sid                 - ID da Seção a qual o Evento pertence.
     * @param {string} data.etid                - ID do Tipo de Evento a ser atualizado.
     * @param {string} data.title               - Título do Evento.
     * @param {string} data.relevance           - Relevância do Evento.
     * @param {string} data.source              - Fonte do Evento.
     * @param {Object} data.date                - Data do Evento.
     * @param {number} data.date.start.year     - Ano de início do Evento.
     * @param {number} data.date.start.month    - Mês de início do Evento.
     * @param {number} data.date.start.day      - Dia de início do Evento.
     * @param {number} data.date.end.year       - Ano de fim do Evento.
     * @param {number} data.date.end.month      - Mês de fim do Evento.
     * @param {number} data.date.end.day        - Dia de fim do Evento.
     * @param {string} data.isDraft             - O Evento é um rascunho?
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateEvent(data) {
        const updateSet = this.buildUpdateSet([
            ['sid', data.sid],
            ['etid', Number(data.etid)],
            ['title', data.title],
            ['relevance', Number(data.relevance)],
            ['source', data.source],
            ['clid', Number(data.clid)],
            ['s_year', data.date.start.year],
            ['s_month', data.date.start.month],
            ['s_day', data.date.start.day],
            ['e_year', data.date.end?.year],
            ['e_month', data.date.end?.month],
            ['e_day', data.date.end?.day],
            ['isDraft', Number(data.isDraft ?? false)]
        ], { withNulls: true });

        let query = `UPDATE event SET ${updateSet} WHERE evid = ?`;
        let params = [data.evid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza o Calendário com o ID especificado.
     * @param {Object} data         - Os dados do Calendário a serem atualizados.
     * @param {number} data.clid    - O identificador do Calendário.
     * @param {string} data.label   - O nome do Calendário.
     * @param {string} data.prefix  - O sufixo usado nas datas do Calendário.
     * @param {string} data.suffix  - O prefixo usado nas datas do Calendário.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateCalendar(data) {
        const updateSet = this.buildUpdateSet([
            ['label', data.label],
            ['prefix', data.prefix],
            ['suffix', data.suffix]
        ]);

        let query = `UPDATE calendars SET ${updateSet} WHERE clid = ?`;
        let params = [data.clid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza os dias da semana do Calendário com o ID especificado.
     * @param {Object} data         - Os dados do Calendário a serem atualizados.
     * @param {number} data.cldid   - O identificador do dia da semana do Calendário.
     * @param {number} data.clid    - O identificador do Calendário.
     * @param {string} data.label   - A abreviação do nome do dia da semana do Calendário.
     * @param {string} data.name    - O nome completo do dia da semana do Calendário.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateCalendarDays(data) {
        const updateSet = this.buildUpdateSet([
            ['label', data.label],
            ['name', data.name],
        ]);

        let query = `UPDATE calendarsDays SET ${updateSet} WHERE cldid = ? AND clid = ?`;
        let params = [];

        params.push(data.cldid);
        params.push(data.clid);

        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza os dias da semana do Calendário com o ID especificado.
     * @param {Object} data         - Os dados do Calendário a serem atualizados.
     * @param {number} data.clmid   - O identificador do mês do Calendário.
     * @param {number} data.clid    - O identificador do Calendário.
     * @param {string} data.label   - A abreviação do nome do dia da semana do Calendário.
     * @param {number} data.size    - O nome completo do dia da semana do Calendário.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateCalendarMonths(data) {
        const updateSet = this.buildUpdateSet([
            ['label', data.label],
            ['size', data.size],
        ]);

        let query = `UPDATE calendarsMonths SET ${updateSet} WHERE clmid = ? AND clid = ?`;
        let params = [];

        params.push(data.clmid);
        params.push(data.clid);

        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza a Árvore de Linhagem com o ID especificado.
     * @param {Object} data         - Os dados a serem atualizados.
     * @param {string} data.ltid    - O ID da Árvore de Linhagem a ser atualizada.
     * @param {string} data.sid     - ID da Seção a qual a Árvore de Linhagem pertence.
     * @param {string} data.founder - O ID da Árvore de Linhagem a ser atualizada.
     * @param {string} data.tree    - A estrutura da Árvore de Linhagem em FamilyScript.
     * @param {string} data.isDraft - A Linhagem é um rascunho?
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateLineageTree(data) {
        const updateSet = this.buildUpdateSet([
            ['title', data.title],
            ['tree', data.tree]
        ]);

        let query = `UPDATE lineageTree SET ${updateSet} WHERE ltid = ?`;
        let params = [data.ltid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza o tipo de Árvore de Linhagem com o ID especificado.
     * @param {Object} data       - Os dados do tipo de Árvore de Linhagem a serem atualizados.
     * @param {string} data.tag   - A nova tag do tipo de Árvore de Linhagem.
     * @param {string} data.label - O novo rótulo do tipo de Árvore de Linhagem.
     * @param {string} data.ltid  - O ID do tipo de Árvore de Linhagem a ser atualizado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateLineageType(data) {
        const updateSet = this.buildUpdateSet([
            ['tag', data.tag],
            ['label', data.label]
        ]);

        let query = `UPDATE lineageType SET ${updateSet} WHERE ltid = ?`;
        let params = [data.ltid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza um mapa no banco de dados com base nos dados fornecidos.
     * 
     * @param {Object} data                 - Dados do mapa a serem atualizados.
     * @param {string} data.mid             - ID do mapa a ser atualizado.
     * @param {string} data.title           - Título do mapa.
     * @param {string} data.flavor          - Texto de descrição ou sabor.
     * @param {string|Buffer} [data.img]    - Dados binários da imagem associada, opcional.
     * @param {string} [data.ext='jpeg']    - Extensão da imagem, padrão é 'jpeg'.
     * @param {boolean} data.isDraft        - Indica se o mapa é um rascunho.     
     * @returns {Promise<Object>}           - Resposta do banco de dados.
     */
    async updateMap(data) {
        if(!data.img) data.img = data.rawData ?? null;

        const updateSet = this.buildUpdateSet([
            ['title', data.title],
            ['flavor', data.flavor],
            ['img', data.img],
            ['ext', data.ext],
            ['isDraft', Number(data.isDraft)]
        ]);

        let query = `UPDATE map SET ${updateSet} WHERE mid = ?`;
        let params = [data.mid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza um elemento do mapa no banco de dados com base nos dados fornecidos.    
     * @param {Object} data         - Os dados do elemento do mapa a serem atualizados.
     * @param {string} data.meid    - ID do elemento do mapa a ser atualizado.
     * @param {string} data.source  - Fonte do elemento do mapa.
     * @param {string} data.points  - Coordenadas do elemento do mapa.    
     * @returns {Promise<Object>}   - Resposta do banco de dados.
     */
    async updateMapElement(data) {
        const updateSet = this.buildUpdateSet([
            ['source', data.source],
            ['points', data.points],
            ['icon', data.icon],
            ['style', data.style]
        ]);

        let query = `UPDATE mapElements SET ${updateSet} WHERE meid = ?`;
        let params = [data.meid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza a Linha do Tempo com o ID especificado.
     * @param {Object} data             - Os dados a serem atualizados.
     * @param {string} data.title       - A estrutura da Árvore de Linhagem em FamilyScript.
     * @param {string} data.flavor      - O ID da Árvore de Linhagem a ser atualizada.
     * @param {string} data.isDraft     - A Linha do Tempo é um rascunho?
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateTimeline(data) {
        const updateSet = this.buildUpdateSet([
            ['title', data.title],
            ['flavor', data.flavor]
        ]);

        let query = `UPDATE timeline SET ${updateSet} WHERE tid = ?`;
        let params = [data.tid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Atualiza uma Configuração com a TAG informada.
     * @param {Object} data             - Os dados a serem atualizados.
     * @param {string} data.group       - O grupo da Configuração a ser atualizada.
     * @param {string} data.tag         - A TAG da Configuração a ser atualizada.
     * @param {string} data.value       - O valor da Configuração a ser atualizada.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async updateSettings(data) {
        const updateSet = this.buildUpdateSet([
            ['value', data.value]
        ]);

        let query = `UPDATE settings SET ${updateSet} WHERE \"group\" = ? AND tag = ?`;
        let params = [data.group, data.tag];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta o Mundo com o ID especificado e todos os seus Capítulos.
     * @param {string} wid - O ID do Mundo a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados, com as queries executadas para deletar a Seção e as Entradas.
     */
    async deleteWorld(wid) {
        let query = 'DELETE FROM worlds WHERE wid = ?;';
        const params = [wid];

        try {
            this.beginTransaction();

            this.results = await this.execQuery(query, params);

            const chapters = await this.getAllWorldChapters(wid);
            for (let chapter of chapters) {
                await this.deleteChapter(chapter.cid);
            }

            this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.results;
    }

    /**
     * Deleta o Capítulo com o ID especificado e todas as suas Seções.
     * @param {number} cid - O ID da Seção a ser deletada.
     * @param {boolean} [openTransaction=true] - Indica se é necessário abrir uma transação com o Banco de Dados ou não ('true' por padrão).
     * @returns {Promise<Object>} A resposta do banco de dados, com as queries executadas para deletar o Capítulo e as Seções.
     */
    async deleteChapter(cid, openTransaction = true) {
        let query = 'DELETE FROM chapter WHERE cid = ?;';
        const params = [cid];

        try {
            if (openTransaction) this.beginTransaction();

            this.results = await this.execQuery(query, params);

            const sections = await this.getAllChaptersSections(cid);
            // Exclui todas as Seções em paralelo para o caso de haver vários registros em um Capítulo, para o caso de um Mundo antigo.
            uniforge.utils.parallelFor(sections, async (section) => {
                await this.deleteSection(section.sid);
            });

            if (openTransaction) this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.results;
    }

    /**
     * Deleta a Seção com o ID especificado e todas as suas Entradas, Eventos e Linhagens.
     * @param {number} sid - O ID da Seção a ser deletada.
     * @param {boolean} [openTransaction=true] - Indica se é necessário abrir uma transação com o Banco de Dados ou não ('true' por padrão).
     * @returns {Promise<Object>} A resposta do banco de dados, com as queries executadas para deletar a Seção e as Entradas.
     */
    async deleteSection(sid) {
        let query = 'DELETE FROM section WHERE sid = ?;';
        const params = [sid];

        try {
            if (openTransaction) this.beginTransaction();

            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM entry WHERE sid = ?;'
            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM event WHERE sid = ?;'
            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM lineageTree WHERE sid = ?;'
            this.results = await this.execQuery(query, params);

            if (openTransaction) this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.results;
    }

    /**
     * Deleta a Entrada com o ID especificado.
     * @param {number} eid - O ID da Entrada a ser deletada.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteEntry(eid) {
        try {
            this.beginTransaction();
            let query = 'DELETE FROM entry WHERE eid = ?;';
            let params = [eid];

            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM event WHERE source = ?;';
            this.results = await this.execQuery(query, params);

            this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.results;
    }

    /**
     * Deleta o Evento com o ID especificado.
     * @param {string} evid - O ID do Evento a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteEvent(evid) {
        let query = 'DELETE FROM event WHERE evid = ?;';
        const params = [evid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta o Calendário com o ID especificado e suas sub-tabelas.
     * @param {number} clid       - O ID do Calendário a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteCalendar(clid) {
        try {
            this.beginTransaction();

            let query = 'DELETE FROM calendarsMonths WHERE clid = ?;';
            let params = [clid];
            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM calendarsDays WHERE clid = ?;';
            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM calendars WHERE clid = ?;';
            this.results = await this.execQuery(query, params);

            this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.result;
    }

    /**
     * Deleta um mês com o ID especificado de um Calendário.
     * @param {number} clmid      - O ID do mês do Calendário a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteCalendarMonth(clmid) {
        let query = 'DELETE FROM calendarsMonths WHERE clmid = ?;';
        let params = [clmid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta a Árvore de Linhagem com o ID especificado.
     * @param {string} ltid         - O ID da Árvore de Linhagem a ser deletada.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteLineageTree(ltid) {
        let query = 'DELETE FROM lineageTree WHERE ltid = ?;';
        let params = [ltid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta o tipo de Árvore de Linhagem com o ID especificado.
     * @param {string} ltid         - O ID da Árvore de Linhagem do tipo a ser deletado.
     * @param {string} tag         - A Tag de identificação do tipo de Linhagem a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteLineageType(ltid, tag) {
        let query = 'DELETE FROM lineageType WHERE ltid = ? AND tag = ?;';
        let params = [ltid, tag];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Desvincula uma Entrada de uma Árvore de Linhagem.
     * @param {string} ltid         - O ID da Árvore de Linhagem.
     * @param {string} eid          - O ID da Entrada a ser desvinculada da Árvore de Linhagem.
     * @returns {Promise<Object>}   - A resposta do banco de dados.
     */
    async deleteLineageTreeEntry(ltid, eid) {
        let query = 'DELETE FROM _lineageTreeEntries WHERE ltid = ? AND eid = ?;';
        let params = [ltid, eid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta o Mapa com o ID especificado e todos os seus Elementos.
     * @param {string} mid - O ID do Mapa a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteMap(mid) {
        try {
            this.beginTransaction();
            let query = 'DELETE FROM map WHERE mid = ?;';
            let params = [mid];

            this.results = await this.execQuery(query, params);

            query = 'DELETE FROM mapElements WHERE mid = ?;';
            this.results = await this.execQuery(query, params);

            this.commitTransaction();
        } catch (error) {
            this.rollbackTransaction(error);
        }

        return this.results;
    }

    /**
     * Deleta o Elemento do Mapa com o ID especificado.
     * @param {string} meid         - O ID do Elemento do Mapa a ser deletado.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteMapElement(meid) {
        let query = 'DELETE FROM mapElements WHERE meid = ?;';
        let params = [meid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Deleta a Linha do Tempo com o ID especificado.
     * @param {string} tid          - O ID da Linha do Tempo a ser deletada.
     * @returns {Promise<Object>} A resposta do banco de dados.
     */
    async deleteTimeline(tid) {
        let query = 'DELETE FROM timeline WHERE tid = ?;';
        let params = [tid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    async deleteTimelineEvent(tid, evid) {
        let query = 'DELETE FROM _timelineEvent WHERE tid = ? AND evid = ?;';
        let params = [tid, evid];
        this.results = await this.execQuery(query, params);

        return this.result;
    }

    /**
     * Obtém o Mundo do Identificador informado.
     * 
     * @async
     * @param {string} wid  - Identificador do Mundo.
     * @returns {Object}    - O Mundo com suas informações ou null se não encontrado.
     */
    async getWorld(wid) {
        let query = 'SELECT * FROM worlds WHERE wid = ?';
        const params = [wid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Obtém o Capítulo do Identificador informado.
     * 
     * @async
     * @param {string} cid  - Identificador do Capítulo.
     * @returns {Object}    - O Capítulo com suas informações ou null se não encontrado.
     */
    async getChapter(cid) {
        let query = 'SELECT * FROM chapter AS C WHERE C.cid = ?';
        const params = [cid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }
    /**
     * Obtém o Tomo a que o capítulo pertence.
     * 
     * @async
     * @param {string} cid - Identificador do Capítulo.
     * @returns {Object} - Um objeto contendo título e icone do Tomo.
     */
    async getChapterTome(cid) {
        let query = 'SELECT C.title, C.tome, T.icon FROM chapter AS C ';
        query += 'INNER JOIN tome AS T ON T.title = C.tome ';
        query += 'WHERE C.cid = ?;';
        const params = [cid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera a Seção com o ID especificado.
     * @param {string} sid - O ID da Seção a ser recuperada.
     * @returns {Promise<Object>} - Uma promessa que resolve para um objeto representando a Seção, ou null se não for encontrado.
     * @property {string} _id        - ID da Seção.
     * @property {string} _label     - Título da Seção.
     * @property {string} sid        - ID da Seção.
     * @property {string} cid        - ID do Cap tulo a qual a Seção pertence.
     * @property {string} title      - Título da Seção.
     * @property {string} htmlString - Conte do HTML da Seção.
     * @property {boolean} isDraft   - A Seção é um rascunho? (falso por padrão).
     * @property {boolean} hasLineage   - A Seção é tem linhagem? (falso por padrão).
     */
    async getSection(sid) {
        let query = 'SELECT * FROM section WHERE sid = ?';
        const params = [sid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Obtém as seções pertencentes a um tomo específico.
     * 
     * @async
     * @param {string} tome - Identificador do Tomo.
     * @returns {Promise<Array<Object>>} - Uma promessa que resolve para um array de objetos representando as seções.
    */
    async getSectionsFromTome(tome) {
        let query = 'SELECT S.cid, S.title AS label FROM section AS S ' +
            'INNER JOIN chapter AS C ON C.cid = S.cid ' +
            `WHERE S.tome = ?`;
        const params = [tome];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Obtém as seções pertencentes a um capítulo específico.
     * 
     * @async
     * @param {string} cid - Identificador do Capítulo.
     * @returns {Promise<Array<Object>>} - Uma promessa que resolve para um array de objetos representando as seções.
    */
    async getSectionsFromChapter(cid) {
        let query = 'SELECT * FROM section AS S WHERE S.cid = ?;';
        const params = [cid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Retorna uma entrada com base no seu ID.
     * 
     * @param {string} eid - O ID da Entrada a ser buscada.
     * @returns {Promise<Object|null>} - Uma promessa que resolve para um objeto representando a Entrada, ou null se a Entrada não existir.
     */
    async getEntry(eid) {
        let query = 'SELECT * FROM entry WHERE eid = ?;';
        const params = [eid];

        this.results = await uniforge.sql.query(query, params);
        return this.resultv;
    }

    /**
     * Retorna uma entrada com o icone da Seção a qual ela pertence.
     * @param {string} eid - Identificador da Entrada a ser buscada.
     * @returns {Promise<Object>} - Uma promessa que resolve para um objeto representando a Entrada com o icone da Seção.
     */
    async getEntryWithIcon(eid) {
        let query = 'SELECT E.*, S.title AS section, C.icon FROM entry AS E ';
        query += 'INNER JOIN section AS S ON S.cid = E.cid ';
        query += 'INNER JOIN chapter AS C ON C.sid = C.sid ';
        query += 'WHERE eid = ?'
        const params = [eid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera todas as entradas de uma seção específica.
     * 
     * @param {string} sid - O ID da seção cujas entradas devem ser recuperadas.
     * @returns {Promise<Array<Object>>} - Uma promessa que resolve para um array de objetos representando as entradas da seção.
    */
    async getEntriesFromSection(sid) {
        let query = 'SELECT * FROM entry WHERE sid = ?;';
        const params = [sid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera a Árvore de Linhagem de um Tomo.
     * @param {string} ltid         - ID da Árvore de Linhagem.
     * @return {Promise<Object>} Retorna um objeto com as informações da Árvore de Linhagem.
     * @property {string} _id       - ID da Árvore de Linhagem.
     * @property {string} ltid      - ID da Árvore de Linhagem.
     * @property {string} sid       - ID da Seção a qual a Árvore de Linhagem pertence.
     * @property {string} founder   - ID da Entrada que serve de fundador para a Árvore de Linhagem.
     * @property {string} tree      - String contendo a estrutura da Árvore de Linhagem em FamilyScript.
     * @property {boolean} isDraft  - A Árvore de Linhagem é rascunho? (falso por padrão).
    */
    async getLineageTree(ltid) {
        let query = 'SELECT * FROM lineageTree WHERE ltid = ?;';
        const params = [ltid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera a Árvore de Linhagem de um Tomo.
     * @param {string} eid          - ID da Entidade a que perteence a Árvore de Linhagem.
     * @return {Promise<Object>} Retorna um objeto com as informações da Árvore de Linhagem.
     * @property {string} _id       - ID da Árvore de Linhagem.
     * @property {string} ltid      - ID da Árvore de Linhagem.
     * @property {string} sid       - ID da Seção a qual a Árvore de Linhagem pertence.
     * @property {string} founder   - ID da Entrada que serve de fundador para a Árvore de Linhagem.
     * @property {string} tree      - String contendo a estrutura da Árvore de Linhagem em FamilyScript.
     * @property {boolean} isDraft  - A Árvore de Linhagem é rascunho? (falso por padrão).
    */
    async getLineageTreeFromEntry(eid) {
        let query = 'SELECT * FROM lineageTree WHERE eid = ?;';
        const params = [eid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera um tipo de Árvore de Linhagem com base no ID da linhagem e na tag especificada.
     * @param {Object} data       - Os dados contendo o ID da linhagem e a tag do tipo.
     * @param {string} data.ltid  - O ID da Árvore de Linhagem.
     * @param {string} data.tag   - A tag do tipo de Árvore de Linhagem.
     * @returns {Promise<Object|null>} Retorna um objeto com as informações do tipo de Árvore de Linhagem ou null se não encontrado.
    */
    async getLineageType(data) {
        let query = 'SELECT * FROM lineageType WHERE ltid = ? AND tag = ?;';
        const params = [data.ltid, data.tag];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera um Mapa com base no ID especificado.
     * @param {string} mid - O ID do Mapa.
     * @returns {Promise<Object|null>} Retorna um objeto com as informações do Mapa ou null se não encontrado.
     */
    async getMap(mid) {
        let query = 'SELECT * FROM map WHERE mid = ?;';
        const params = [mid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera um Elemento do Mapa com base no ID especificado.
     * @param {string} meid - O ID do Elemento do Mapa.
     * @returns {Promise<Object|null>} Retorna um objeto com as informações do Elemento do Mapa ou null se não encontrado.
    */
    async getMapElement(meid) {
        let query = 'SELECT * FROM mapElement WHERE meid = ?;';
        const params = [meid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Recupera uma Linha do Tempo pelo ID especificado.
     * @param {string} tid - O ID da Linha do Tempo.
     * @returns {Promise<Object|null>} Retorna um objeto com as informações da Linha do Tempo ou null se não encontrada.
    */
    async getTimeline(tid) {
        let query = 'SELECT * FROM timeline WHERE tid = ?;';
        const params = [tid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Retorna uma imagem associada a um uuid da tabela `_textImages`.
     * 
     * @param {string} uuid - Identificador nico da imagem.
     * 
     * @returns {Promise<Object>} - Resultado da execu o do comando.
     */
    async getTextImage(uuid) {
        let query = 'SELECT * FROM _textImages AS TI WHERE TI.uuid = ?;';
        const params = [uuid];

        this.results = await uniforge.sql.query(query, params);
        return this.result.first();
    }

    /**
     * Retorna todos os calendários cadastrados no banco de dados.
     * 
     * @returns {Promise<Object>} - Um objeto cujas chaves s o os IDs dos calendários e os valores s o objetos 
     *                              contendo as informa es dos calendários, incluindo os meses e os dias.
     */
    async getCalendars() {
        let query = 'SELECT * FROM calendars;';
        const rows = await uniforge.sql.query(query);
        let params = [];

        const result = {};

        for (let row of rows) {
            const data = {
                _id: Number(row.clid),
                _label: row.label,
                clid: Number(row.clid),
                label: row.label,
                prefix: row.prefix,
                suffix: row.suffix,
                months: [],
                days: [],
                daysInMonth: [],
            }

            query = 'SELECT clmid, label FROM calendarsMonths WHERE clid = ?;';
            params = [Number(row.clid)];
            const months = await uniforge.sql.query(query, params);

            for (let month of months) {
                data.months.push(month.label);

                query = 'SELECT days FROM calendarsDaysInMonths WHERE clmid = ?;';
                params = [month.clmid];
                const dayMonths = await uniforge.sql.query(query, params);
                data.daysInMonth.push(dayMonths[0].days);
            }

            query = 'SELECT label FROM calendarsDays WHERE clid = ?;';
            params = [Number(row.clid)];
            const days = await uniforge.sql.query(query, params);

            for (let day of days) {
                data.days.push(day.label);
            }

            result[Number(data.clid)] = data;
        }

        return result;
    }

    async getAllFolders(root = '*') {
        let query = '';
        if (root === '*') {
            query = 'SELECT * FROM subjectType AS S ORDER BY S.title;';
            return await uniforge.sql.query(query);
        } else {
            const params = [root];
            query = 'SELECT C.cid, C.sid, C.title, C.img, C.htmlString, C.isDraft FROM category AS C ';
            query += 'INNER JOIN subjectType AS S ON S.sid = C.sid ';
            query += 'WHERE S.root = ? AND C.isDraft = 0 ORDER BY S.title;';

            return await uniforge.sql.query(query, params);
        }
    }

    /**
     * Recupera todos os Tomos.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Tomo.
     * @property {string} title     - Título / Identificador do Tomo.
     * @property {string} icon      - Ícone do Tomo.
     */
    async getAllTomes() {
        try {
            const query = 'SELECT * FROM tome';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.title,
                ...row
            }));
        } catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os Mundos.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Mundo.
     * @property {string} _id           - ID do Mundo.
     * @property {string} _label        - Título do Mundo.
     * @property {string} wid           - ID do Mundo.
     * @property {string} title         - Título do Mundo.
     * @property {string} description   - Descrição do Mundo.
     * @property {boolean} hasMap       - Indica se o Mundo utiliza Mapas.
     */
    async getAllWorlds() {
        try {
            const query = 'SELECT * FROM worlds ORDER BY title';

            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.wid,
                _label: row.title,
                ...row
            }));
        } catch (error) {
            console.error(error);
        }
    }
    /**
     * Recupera todos os Capítulos de um Mundo.
     * @param {string} wid              - Identificador do Mundo.
     * @return {Promise<Array<Object>>} - Retorna um array de objetos com as informações de cada Capítulo do Mundo.
     * @property {string} origin        - ID do Mundo de origem.
     * @property {string} cid           - ID do Capítulo.
     */
    async getAllWorldChapters(wid) {
        try {
            const query = 'SELECT * FROM chapter WHERE wid = ? ORDER BY title';
            const params = [wid];

            this.results = await uniforge.sql.query(query, params);;
            return this.result.map(row => ({
                origin: row.wid,
                cid: row.cid
            }));
        } catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os Capítulos.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Capítulo.
     * @property {string} _id       - ID do Capítulo.
     * @property {string} _label    - Título do Capítulo.
     * @property {string} cid       - ID do Capítulo.
     * @property {string} tome      - ID do Tomo a qual o Capítulo pertence.
     * @property {string} title     - Título do Capítulo.
     * @property {string} icon      - Ícone do Capítulo.
     * @property {number} type      - Tipo do Capítulo.
     */
    async getAllChapters() {
        try {
            let query = 'SELECT C.* FROM chapter AS C ';
            query += 'INNER JOIN worlds AS W ON W.wid = C.wid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY C.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.cid,
                _label: row.title,
                ...row
            }));
        } catch (error) {
            console.error(error);
        }
    }
    /**
     * Recupera todas as Seções de um Capítulo.
     * @param {string} cid              - Identificador do Capítulo.
     * @return {Promise<Array<Object>>} - Retorna um array de objetos com as informações de cada Seção do Capítulo.
     * @property {string} origin        - ID do Capítulo de origem.
     * @property {string} sid           - ID da Seção.
     */
    async getAllChaptersSections(cid) {
        try {
            const query = 'SELECT * FROM section WHERE cid = ? ORDER BY title';
            const params = [cid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                origin: row.wid,
                sid: row.sid
            }));
        } catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todas as Seções do Mundo.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Seções.
     * @property {string} _id           - ID da Seção.
     * @property {string} _label        - Título da Seção.
     * @property {string} sid           - ID da Seção.
     * @property {string} cid           - ID do Capítulo a qual a Seção pertence.
     * @property {string} title         - Título da Seção.
     * @property {string} htmlString    - Conteúdo HTML da Seção.
     * @property {boolean} isDraft      - Seção é rascunho? (false por padrão).
     */
    async getAllSections() {
        try {
            let query = 'SELECT S.* FROM section AS S ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY S.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.sid,
                _label: row.title,
                ...row
            }));
        } catch (error) {
            console.error(error);
        }
    }

    /**
     * Retorna todas as categorias com suas respectivas entradas e icones.
     * @returns {Promise<Array<Object>>} - Uma promessa que resolve para um array de objetos.
     * @property {string} _id - ID da seção (sid).
     * @property {string} _label - Título da seção.
     * @property {string} icon - URL do icone da seção.
     * @property {Array<Object>} entries - Entradas da seção.
     * @property {string} _id - ID da entrada (eid).
     * @property {string} _label - Título da entrada.
     */
    async getAllSectionWithEntries() {
        let query = 'SELECT S.*, C.icon FROM section AS S ';
        query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
        query += 'ORDER BY C.title, s.title;';
        this.results = await uniforge.sql.query(query);

        this.result.forEach(async row => {
            row._id = row.cid;
            row._label = row.title;
            row.entries = await this.getEntriesFromSection(row.sid);

            row.entries.forEach(entry => {
                entry._id = entry.eid;
                entry._label = entry.title;
            });
        });

        return this.result;
    }

    /**
     * Recupera todas as Entradas.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Entrada.
     * @property {string} _id           - ID da Entrada.
     * @property {string} _label        - Título da Entrada.
     * @property {string} eid           - ID da Entrada.
     * @property {string} sid           - ID da Seção a qual a Entrada pertence.
     * @property {number} etid          - Tipo da Entrada (EntryType).
     * @property {string} title         - Título da Entrada.
     * @property {string} flavor        - Descrição adicional da Entrada.
     * @property {string} htmlString    - Conteúdo HTML da Entrada.
     * @property {blob} img             - Dados em BLOB do arquivo de imagem da Entrada.
     * @property {string} ext           - Extensão do arquivo de imagem da Entrada.
     * @property {boolean} isDraft      - Entrada é rascunho? (false por padrão).
     */

    async getAllEntries() {
        try {
            let query = 'SELECT E.* FROM entry AS E ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY E.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.eid,
                _label: row.title,
                ...row
            }));
        } catch (error) {
            console.error(error);
        }
    }

    async getAllEntriesAndTimelinesExcept(id, type) {
        let query = 'SELECT A.eid AS id, A.title, \'entry\' AS type, S.icon FROM entry AS A ';
        query += 'INNER JOIN category AS C ON C.cid = A.cid ';
        query += 'INNER JOIN subjectType AS S ON S.sid = C.sid ';
        query += 'WHERE A.isDraft = 0';

        if (type == 'entry') query += ` AND A.eid <> '${id}'`;

        query += ' UNION ';
        query += 'SELECT A.tid AS id, A.title, \'timeline\' AS type, S.icon FROM timeline AS A ';
        query += 'INNER JOIN _timelineEvent AS TE ON TE.tid = A.tid ';
        query += 'INNER JOIN event AS EV ON EV.evid = TE.evid ';
        query += 'INNER JOIN entry AS E ON E.eid = EV.source ';
        query += 'INNER JOIN category AS C ON C.cid = E.cid ';
        query += 'INNER JOIN subjectType AS S ON S.sid = C.sid ';
        query += 'WHERE A.isDraft = 0 ';

        if (type == 'timeline') query += ` AND A.tid <> '${id}'`;

        query += 'ORDER BY S.icon, A.title '

        const rows = await uniforge.sql.query(query);

        return rows;
    }

    /**
     * Retorna todas as entradas (com seus respectivos IDs de Seção e Categoria) 
     * juntamente com o icone da Seção a qual a entrada pertence.
     * @returns {Promise<Array<Object>>}    - Uma promessa que resolve para um array de objetos.
     * @property {string} _id               - ID da Entrada.
     * @property {string} eid               - ID da Entrada.
     * @property {string} sid               - ID da Seção a qual a Entrada pertence.
     * @property {string} cid               - ID do Capítulo a qual a Entrada pertence.
     * @property {string} title             - Título da Entrada.
     * @property {string} section           - Título da Seção a qual a Entrada pertence.
     * @property {string} icon              - URL do icone da Seção a qual a Entrada pertence.
    */
    async getAllEntriesWithIcon() {
        let query = 'SELECT E.*, S.title AS section, C.icon FROM entry AS E ';
        query += 'INNER JOIN section AS S ON S.cid = E.cid ';
        query += 'INNER JOIN chapter AS C ON C.sid = S.sid ';

        this.results = await uniforge.sql.query(query);
        return this.result;
    }

    /**
     * Recupera todos os Eventos.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Evento.
     * @property {string} _id           - ID do Evento.
     * @property {string} evid          - ID do Evento.
     * @property {string} sid           - ID da Seção a qual o Evento pertence.
     * @property {number} etid          - Tipo do Evento (EntryType).
     * @property {string} title         - Título do Evento.
     * @property {string} flavor        - Descrição adicional do Evento.     
     * @property {number} relevance     - Relevância do Evento.
     * @property {string} source        - ID da Entrada que serve de fonte para o Evento.
     * @property {string} s_day         - Data de início do Evento.
     * @property {string} s_month       - Data de início do Evento.
     * @property {string} s_year        - Data de início do Evento.
     * @property {string} e_day         - Data de término do Evento.
     * @property {string} e_month       - Data de término do Evento.
     * @property {string} e_year        - Data de término do Evento.     
     * @property {boolean} isDraft      - Evento é rascunho? (false por padrão).
    */
    async getAllEvents() {
        try {
            let query = 'SELECT EV.* FROM event AS EV ';
            query += 'INNER JOIN entry AS E ON EV.source = E.eid ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY EV.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.evid,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }


    /**
     * Recupera todas as árvores de linhagem.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Árvore de Linhagem.
     * @property {string} _id           - ID da Árvore de Linhagem.
     * @property {string} ltid          - ID da Árvore de Linhagem.
     * @property {string} sid           - ID da Seção a qual a Árvore de Linhagem pertence.
     * @property {string} founder       - ID da Entrada que serve de fundador para a Árvore de Linhagem.
     * @property {string} tree          - String contendo a estrutura da Árvore de Linhagem em FamilyScript.
     * @property {boolean} isDraft      - A Árvore de Linhagem é rascunho? (false por padrão).
    */
    async getAllLineageTrees() {
        try {

            let query = 'SELECT L.* FROM lineageTree AS L ';
            query += 'INNER JOIN entry AS E ON L.eid = E.eid ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY L.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.ltid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os tipos de Árvore de Linhagem.
     * @param {string} ltid - ID da Árvore de Linhagem.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada tipo de Árvore de Linhagem.
     * @property {string} _id           - ID do tipo de Árvore de Linhagem.
     * @property {string} _label        - Rótulo do tipo de Árvore de Linhagem.
     * @property {string} ltid          - ID da Árvore de Linhagem.
     * @property {string} tag           - Tag do tipo de Árvore de Linhagem.
     * @property {string} label         - Rótulo do tipo de Árvore de Linhagem.
    */
    async getAllLineageTypes() {
        try {
            let query = 'SELECT LT.* FROM lineageType AS LT ';
            query += 'INNER JOIN lineageTree AS L ON LT.ltid = L.eid ';
            query += 'INNER JOIN entry AS E ON L.eid = E.eid ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY LT.label;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.tag,
                _label: row.label,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todas as entradas de uma árvore de linhagem.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Árvore de Linhagem.
     * @property {string} ltid           - ID da Árvore de Linhagem.
    */
    async getAllLineageTreeEntries() {
        try {
            const query = 'SELECT * FROM _lineageTreeEntries';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os mapas.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada mapa.
     * @property {string} _id           - ID do mapa.
     * @property {string} _label        - Título do mapa.
     * @property {string} mid           - ID do mapa.
     * @property {string} sid           - ID da Seção a qual o mapa pertence.
     * @property {string} title         - Título do mapa.
     * @property {string} flavor        - Texto de descri o ou sabor do mapa.
     * @property {string|Buffer} img    - Dados bin rios da imagem associada.
     * @property {string} ext           - Extens o da imagem.
     * @property {boolean} isDraft      - O mapa é um rascunho? (false por padrão).
    */
    async getAllMaps() {
        try {
            let query = 'SELECT M.* FROM map AS M ';
            query += 'LEFT OUTER JOIN section AS S ON S.sid = M.sid ';
            query += 'LEFT JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? OR M.mid = ?';
            query += 'ORDER BY M.title;';

            const params = [];

            params.push(uniforge.world.wid);
            params.push(uniforge.constants.leaflet.DEFAULT_MID);

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.mid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os Elementos do Mapa.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Elemento do Mapa.
     * @property {string} _id           - ID do Elemento do Mapa.
     * @property {string} _label        - Rótulo do Elemento do Mapa.
     * @property {string} meid          - ID do Elemento do Mapa.
     * @property {string} mid           - ID do Mapa a qual o Elemento faz parte.
     * @property {number} epoch         - Época do Elemento do Mapa.
     * @property {string} type          - Tipo do Elemento do Mapa.
     * @property {string} icon          - Ícone do Elemento do Mapa.
     * @property {string} source        - Entrada de Origem do Elemento do Mapa, se houver (sourceType.uuid).
     * @property {string} points         - Coordenadas do Elemento do Mapa.
     */
    async getAllMapElements() {
        try {
            let query = 'SELECT ME.* FROM mapElements AS ME ';
            query += 'INNER JOIN map AS M ON ME.mid = M.mid ';
            query += 'INNER JOIN section AS S ON M.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY M.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.meid,
                _label: row.label,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todos os Elementos do Mapa pertencentes a um Mapa específico.
     * 
     * @async
     * @param {string} mid - Identificador do Mapa.
     * @returns {Promise<Array<Object>>} - Uma promessa que resolve para um array de objetos com as informações de cada Elemento do Mapa.
     * @property {string} _id       - ID do Elemento do Mapa.
     * @property {string} _label    - Rótulo do Elemento do Mapa.
     * @property {string} meid      - ID do Elemento do Mapa.
     * @property {string} mid       - ID do Mapa a qual o Elemento faz parte.
     * @property {number} epoch     - Época do Elemento do Mapa.
     * @property {string} type      - Tipo do Elemento do Mapa.
     * @property {string} icon      - Ícone do Elemento do Mapa.
     * @property {string} source    - Entrada de Origem do Elemento do Mapa, se houver (sourceType.uuid).
     * @property {string} points    - Coordenadas do Elemento do Mapa.
    */
    async getAllMapElementsFromMap(mid) {
        const query = 'SELECT * FROM mapElements WHERE mid = ?';
        const params = [mid];
        this.results = await uniforge.sql.query(query, params);
        return this.result.map(row => ({
            _id: row.meid,
            _label: row.label,
            ...row
        }));
    }

    /**
     * Recupera todas as Linhas do Tempo.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Linha do Tempo.
     * @property {string} _id           - ID da Linha do Tempo.
     * @property {string} _label        - Título da Linha do Tempo.
     * @property {string} tid           - ID da Linha do Tempo.
     * @property {string} title         - Título da Linha do Tempo.
     * @property {string} flavor        - Descrição adicional da Linha do Tempo.
     * @property {boolean} isDraft      - Linha do Tempo é rascunho? (false por padrão).
    */
    async getAllTimelines() {
        try {
            let query = 'SELECT T.* FROM timeline AS T ';
            query += 'INNER JOIN _timelineEvent AS TEV ON T.tid = TEV.tid ';
            query += 'INNER JOIN event AS EV ON TEV.evid = EV.evid ';
            query += 'INNER JOIN entry AS E ON EV.source = E.eid ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY EV.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: row.tid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Recupera todas os Eventos associados a uma Linhas do Tempo.
     * @return {Promise<Array<Object>>} Retorna um array de objetos com as informações de cada Linha do Tempo.
     * @property {string} tid           - ID da Linha do Tempo.
     * @property {string} evid         - ID do Evento da Linha do Tempo.
    */
    async getAllTimelineEvents() {
        try {
            let query = 'SELECT TEV.* FROM _timelineEvent AS TEV ';
            query += 'INNER JOIN event AS EV ON TEV.evid = EV.evid ';
            query += 'INNER JOIN entry AS E ON EV.source = E.eid ';
            query += 'INNER JOIN section AS S ON E.sid = S.sid ';
            query += 'INNER JOIN chapter AS C ON C.cid = S.cid ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY EV.title;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result;
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela calendars
    async getAllCalendars() {
        try {
            let query = 'SELECT C.* FROM calendars AS C ';
            query += 'WHERE C.wid = ? ';
            query += 'ORDER BY C.label;';

            const params = [uniforge.world.wid];

            this.results = await uniforge.sql.query(query, params);
            return this.result.map(row => ({
                _id: Number(row.clid),
                _label: row.label,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela calendarsMonths
    async getAllCalendarsMonths() {
        try {
            const query = 'SELECT * FROM calendarsMonths';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.clmid,
                _label: row.label,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela calendarsDays
    async getAllCalendarsDays() {
        try {
            const query = 'SELECT * FROM calendarsDays';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.cldid,
                _label: row.label,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela _textImages
    async getAllTextImages() {
        try {
            const query = 'SELECT * FROM _textImages';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.uuid,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela relevance
    async getAllRelevances() {
        try {
            const query = 'SELECT * FROM relevance';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.rid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Retorna todos os Tipos de Capítulos do banco de dados.
     * 
     * @returns {Promise<Object[]>} Uma promessa que resolve em um array de objetos com
     *  os dados de cada Tipo de Capítulos encontrado no banco de dados.
     */
    async getAllChapterTypes() {
        try {
            let query = 'SELECT * FROM chapterType';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.ctid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela entryTypes
    async getAllEntryTypes() {
        try {
            const query = 'SELECT * FROM entryType';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.etid,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    // Função para a tabela settings
    async getAllSettings() {
        try {
            const query = 'SELECT * FROM settings';
            this.results = await uniforge.sql.query(query);
            return this.result.map(row => ({
                _id: row.tag,
                _label: row.title,
                ...row
            }));
        }
        catch (error) {
            console.error(error);
        }
    }

    /**
     * Cria a tabela 'tome' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Tomos.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createTomeTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `tome` (' +
            '`title` VARCHAR(16) NOT NULL,' + // Identificador do Tomo.
            '`label` TEXT NOT NULL,' + // Label do Tomo.
            '`icon` VARCHAR(255) NOT NULL,' + // Ícone do Tomo.
            '`enabled` BOOLEAN DEFAULT 1 NOT NULL,' + // Tomo está ativo.
            'PRIMARY KEY (`title`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'tome\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'worlds' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Mundos cadastrados no sistema.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createWorldsTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `worlds` (' +
            '`wid` VARCHAR(16) NOT NULL,' +                             // Identificador do Mundo.
            '`title` VARCHAR(255) NOT NULL DEFAULT "Novo Mundo",' +     // Título do Mundo (Padrão 'Novo Mundo').
            '`description` TEXT NULL,' +                                // Descrição do Mundo.           
            '`theme` VARCHAR(255) NOT NULL DEFAULT "theme-neutral",' +  // Título do Mundo (Padrão 'Neutro').
            '`hasMap` BOOLEAN NULL DEFAULT 1,' +   // A Entrada é um rascunho (verdadeiro por padrão).
            'PRIMARY KEY (`wid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'worlds\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'chapter' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Capítulos.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createChapterTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `chapter` (' +
            '`cid` VARCHAR(16) NOT NULL,' +                 // Identificador do Capítulo.
            '`wid` VARCHAR(16) NOT NULL,' +                 // Identificador do Mundo ao qual o Capítulo pertence.
            '`tome` VARCHAR(16) NOT NULL,' +                // Identificador do Tomo a que o Capítulo pertence.
            '`title` TEXT NOT NULL,' +                      // Título do Capítulo.
            '`icon` VARCHAR(255) NOT NULL,' +               // Ícone do Capítulo.
            '`type` INTEGER NOT NULL,' +                    // Tipo do Capítulo (material, imaterial, linhagem).
            '`hasLineage` BOOLEAN DEFAULT 0 NOT NULL,' +    // Representa uma linhagem (padrão 'false').
            'PRIMARY KEY (`cid`, `wid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'chapter\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'chapter' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Capítulos.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createChapterTypeTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `chapterType` (' +
            '`ctid` VARCHAR(16) NOT NULL,' +                // Identificador do Tipo de Capítulo.            
            '`title` VARCHAR(255) NOT NULL,' +              // Título do Tipo de Capítulo.
            'PRIMARY KEY (`ctid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'chapterType\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'section' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre as Seções.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createSectionTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `section` (' +
            '`sid` VARCHAR(16) NOT NULL,' +             // Identificador da Seção.
            '`cid` VARCHAR(16) NOT NULL,' +             // Identificador do Capítulo a que a Seção pertence.
            '`title` TEXT NOT NULL,' +                  // Título da Seção.
            '`htmlString` TEXT NULL,' +                 // Corpo do texto de descrição da Seção.
            '`isDraft` BOOLEAN NOT NULL DEFAULT 0,' +   // A Seção é um rascunho (falso por padrão).
            'PRIMARY KEY (`sid`,`cid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'section\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'entry' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre as Entradas.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createEntryTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `entry` (' +
            '`eid` VARCHAR(16) NOT NULL,' +             // Identificador da Entrada.
            '`sid` VARCHAR(16) NOT NULL,' +             // Identificador da Seção a que a Entrada pertence.
            '`etid` INTEGER NOT NULL DEFAULT 1,' +      // Tipo de Entrada.
            '`title` TEXT NOT NULL,' +                  // Título da Entrada.
            '`flavor` TEXT NULL,' +                     // Texto de floreio da Entrada.
            '`htmlString` TEXT NULL,' +                 // Corpo do texto de descrição da Entrada.
            '`img` BLOB NULL,' +                        // BLOB da imagem da Entrada.
            '`ext` VARCHAR(5) NULL,' +                  // Extensão original do arquivo da imagem da Entrada.
            '`infoData` TEXT NULL,' +                   // Informações adicionais da Entrada.
            '`isDraft` BOOLEAN NOT NULL DEFAULT 0,' +   // A Entrada é um rascunho (falso por padrão).
            'PRIMARY KEY (`eid`,`sid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'entry\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'event' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Eventos.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createEventTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `event` (' +
            '`evid` VARCHAR(16) NOT NULL,' +                // Identificador do Evento.
            '`sid` VARCHAR(16) NOT NULL,' +                 // Identificador da Seção a que o Evento pertence.
            '`etid` INTEGER NOT NULL DEFAULT 1,' +          // Tipo de Evento.        
            '`title` TEXT NOT NULL,' +                      // Título do Evento.
            '`flavor` TEXT NULL,' +                         // Texto de floreio do Evento. 
            '`relevance` INTEGER NOT NULL DEFAULT 1,' +     // Relevância da Evento.       
            '`source` VARCHAR(16) NULL,' +                  // Entrada fonte do Evento.
            '`clid` INTEGER NOT NULL DEFAULT 1,' +          // Tipo do Calendário.
            '`s_day` INTEGER NOT NULL DEFAULT 1,' +         // Dia de Início do Evento.
            '`s_month` INTEGER NOT NULL DEFAULT 1,' +       // Mês de Início do Evento.
            '`s_year` INTEGER NOT NULL DEFAULT 1,' +        // Ano de Início do Evento.
            '`e_day` INTEGER NULL,' +                       // Dia de Final do Evento.
            '`e_month` INTEGER NULL,' +                     // Mês de Final do Evento.
            '`e_year` INTEGER NULL,' +                      // Ano de Final do Evento.
            '`isDraft` BOOLEAN NOT NULL DEFAULT 0,' +       // O Evento é um rascunho (falso por padrão).
            'PRIMARY KEY (`evid`,`sid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'event\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'lineageTree' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre as Linhagens.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createLineageTreeTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `lineageTree` (' +
            '`ltid` VARCHAR(16) NOT NULL,' +            // Identificador da Linhagem.
            '`eid` VARCHAR(16) NOT NULL,' +             // Identificador da Entrada Fundadora da Linhagem.
            '`title` TEXT NOT NULL,' +                  // Título da Árvore.
            '`tree` TEXT NOT NULL,' +                   // Árvore da Linhagem (Utilizado o formato 'FamilyScript').        
            '`isDraft` BOOLEAN NULL DEFAULT 0,' +   // A linhagem é um rascunho (falso por padrão).
            'PRIMARY KEY (`ltid`,`eid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'lineageTree\' criada....OK.');

        return this.result;
    }


    /**
     * Cria a tabela 'lineageType' no banco de dados.
     * 
     * Essa tabela é usada para armazenar tipos de entradas de uma Linhagem.
     * Cada tipo de linhagem é identificado por um identificador único combinado da Linhagem (ltid)
     * com a tag do Tipo.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
    */
    async createLineageTypeTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `lineageType` (' +
            '`ltid` VARCHAR(16) NOT NULL,' +            // Identificador da Linhagem.
            '`tag` VARCHAR(5) NOT NULL,' +              // Identificador da Seção a que a Linhagem pertence.
            '`label` VARCHAR(255) NOT NULL,' +          // Fundador da Linhagem (Identificador daprimeira Primeira da linhagem).        
            'PRIMARY KEY (`tag`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'lineageType\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela de vínculo '_lineageTreeEntries' no banco de dados.
     * 
     * Essa tabela é usada para armazenar as Entradas vinculadas a uma Árvore de Linhagem.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createLineageTreeEntriesTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `_lineageTreeEntries` (' +
            '`ltid` VARCHAR(16) NOT NULL,' +             // Identificador da Linhagem.
            '`eid` VARCHAR(16) NOT NULL,' +              // Identificador da Entrada Fundadora da Linhagem.
            '`code` VARCHAR(5) NOT NULL,' +              // Identificador da Entrada dentro da Árvore.
            '`isRoot` BOOLEAN NOT NULL DEFAULT 0,' +     // É a Entrada Fundadora da Linhagem.
            '`isVirtual` BOOLEAN NOT NULL DEFAULT 0,' +      // A Entrada é virtual? (Existe apenas para dar sentido à Linhagem).
            'PRIMARY KEY (`ltid`,`eid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'_lineageTreeEntries\' criada....OK.');

        return this.result;
    }

    async createMapTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `map` (' +
            '`mid` VARCHAR(16) NOT NULL,' +             // Identificador do mapa.
            '`sid` VARCHAR(16) NOT NULL,' +             // Identificador da Seção a que o mapa pertence.
            '`title` TEXT NOT NULL,' +                  // Título do mapa.
            '`flavor` TEXT NULL,' +                     // Texto de descrição do mapa.
            '`img` BLOB NULL,' +                        // BLOB da imagem do mapa.
            '`ext` VARCHAR(5) NULL,' +                  // Extensão original do arquivo do mapa.
            '`isDraft` BOOLEAN NOT NULL DEFAULT 0,' +   // O mapa é um rascunho (falso por padrão).
            'PRIMARY KEY (`mid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'map\' criada....OK.');

        return this.result;
    }

    async createMapElementsTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `mapElements` (' +
            '`meid` VARCHAR(16) NOT NULL,' +             // Identificador do elemento do mapa.
            '`mid` VARCHAR(16) NOT NULL,' +              // Identificador do mapa ao qual o elemento pertence.
            '`epoch` INT NOT NULL,' +                    // Época do elemento do mapa.
            '`type` varchar(16) NOT NULL,' +             // Tipo do elemento do mapa.
            '`icon` varchar(16) NOT NULL,' +             // Ícone do elemento do mapa.
            '`source` VARCHAR(100) NULL,' +              // Fonte do elemento do mapa, se houver ('sourceType{uuid}').
            '`points` TEXT NOT NULL,' +                  // Pontos do elemento do mapa.
            '`style` TEXT NULL,' +                       // Estilo do elemento do mapa.
            'PRIMARY KEY (`meid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'mapElements\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'timeline' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre as Linhas do Tempo.
     * Cada linha do tempo é identificada por um identificador único (tid), 
     * possui um título, uma descrição adicional (flavor), e um indicador 
     * de rascunho.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
    */
    async createTimelineTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `timeline` (' +
            '`tid` VARCHAR(16) NOT NULL,' +             // Identificador da Linha do Tempo.        
            '`title` TEXT NOT NULL,' +                  // Título da Linha do Tempo.        
            '`flavor` TEXT NOT NULL,' +                 // Descrição adicional da Linha do Tempo.          
            'PRIMARY KEY (`tid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'timeline\' criada....OK.');

        return this.result;
    }
    /**
     * Cria a tabela '_timelineEvent' no banco de dados.
     *
     * Essa tabela é usada para armazenar a relação entre Linhas do Tempo e Eventos.
     * Cada registro associa um identificador de Linha do Tempo (tid) a um identificador de Evento (evid).
     *
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createTimelineEventsTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `_timelineEvent` (' +
            '`tid` VARCHAR(16) NOT NULL,' +             // Identificador da Linha do Tempo.
            '`evid` VARCHAR(16) NOT NULL,' +            // Identificador do Evento.
            'PRIMARY KEY (`tid`, `evid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'_timelineEvent\' criada....OK.');

        return this.result;
    }


    /**
     * Cria a tabela '_textImages' no banco de dados.
     * 
     * Essa tabela é usada para armazenar imagens dos textos de cada Entrada e Seção.
     * Cada registro associa um identificador único (uuid) a uma imagem binária (BLOB) e a sua extensão.
     * 
     * @returns {Promise<void>} Uma promessa que informa se a tabela foi criada com sucesso.
     */
    async createTextImagesTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `_textImages` (' +
            '`uuid` VARCHAR(16) NOT NULL,' +                // Identificador da Linhagem.        
            '`raw` BLOB NOT NULL,' +                        // Árvore da Linhagem (Utilizado o formato 'FamilyScript').        
            '`ext` VARCHAR(5) NOT NULL DEFAULT `jpeg`,' +   // A linhagem é um rascunho (falso por padrão).
            'PRIMARY KEY (`uuid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'_textImages\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'entryType' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os Tipos de Entrada.
     * Primeiro, remove a tabela existente caso ela exista, e então cria uma nova tabela.
     * 
     * @param {boolean} [dropFirst=true] - Indica se a tabela deve ser destruída antes de construída.
     * 
     * @returns {Promise<Object>} Uma promessa que informa as alterações realizadas no banco de dados.
    */
    async createEntryTypeTable(dropFirst = true) {
        let query = 'DROP TABLE IF EXISTS entryType';
        if (dropFirst) this.results = await this.execQuery(query);

        query = 'CREATE TABLE IF NOT EXISTS `entryType` (' +
            '`etid` INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,' +  // Identificador dos Tipos de Entrada.        
            '`title` TEXT NOT NULL,' +                              // Título do Tipo de Entrada.
            '`icon` VARCHAR(255) NULL,' +                           // Ícone do Tipo de Entrada.
            '`isMaterial` BOOLEAN NOT NULL DEFAULT 1,' +            // A Seção é material (true por padrão).
            '`isEntity` BOOLEAN NOT NULL DEFAULT 0,' +              // A Seção é entidade (false por padrão).
            'UNIQUE (`etid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'entryType\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'relevance' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre a relevância de um evento de uma Timeline.
     * Primeiro, remove a tabela existente caso ela exista, e então cria uma nova tabela.
     * 
     * @returns {Promise<Object>} Uma promessa que informa as alterações realizadas no banco de dados.
    */
    async createRelevanceTable(dropFirst = true) {
        let query = 'DROP TABLE IF EXISTS relevance';
        let changes = 0;
        if (dropFirst) this.results = await this.execQuery(query);

        query = 'CREATE TABLE IF NOT EXISTS `relevance` (' +
            '`rid` INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,' +   // Identificador da Relevância.        
            '`title` VARCHAR(255) NULL,' +                          // Título da Relevância.        
            'UNIQUE (`rid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'relevance\' criada....OK.');

        return this.result;
    }

    /**
     * Popula a tabela 'calendars' com registros dos Calendários padrões.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateCalendarsTable() {
        console.log('Populando tabela \'calendars\'....');

        const calendars = [
            {
                label: 'Ayruídico',
                prefix: '',
                suffix: 'a.T.|d.T.'
            },
            {
                label: 'Druídico',
                prefix: '',
                suffix: ''
            },
        ];

        let query = 'INSERT INTO calendars (label, prefix, suffix) ';
        query += 'VALUES (?,?,?);';

        for (let calendar of calendars) {
            let params = [];

            params.push(calendar.label);
            params.push(calendar.prefix);
            params.push(calendar.suffix);

            this.results = await this.execQuery(query, params);
        }

        console.log('Tabela \'calendars\' populada....OK.');

        return this.result;
    }

    /**
     * Popula a tabela 'calendarsDays' com registros dos Dias da Semana dos Calendários padrões.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateDaysTable() {
        console.log('Populando tabela \'calendarsDays\'....');

        const days = [
            {
                clid: 1,
                label: 'Dom',
                name: 'Domingo'
            },
            {
                clid: 1,
                label: 'Seg',
                name: 'Segunda'
            },
            {
                clid: 1,
                label: 'Ter',
                name: 'Terça'
            },
            {
                clid: 1,
                label: 'Qua',
                name: 'Quarta'
            },
            {
                clid: 1,
                label: 'Qui',
                name: 'Quinta'
            },
            {
                clid: 1,
                label: 'Sex',
                name: 'Sexta'
            },
            {
                clid: 1,
                label: 'Sab',
                name: 'Sábado'
            },
            {
                clid: 2,
                label: 'Dom',
                name: 'Domingo'
            },
            {
                clid: 2,
                label: 'Seg',
                name: 'Segunda'
            },
            {
                clid: 2,
                label: 'Ter',
                name: 'Terça'
            },
            {
                clid: 2,
                label: 'Qua',
                name: 'Quarta'
            },
            {
                clid: 2,
                label: 'Qui',
                name: 'Quinta'
            },
            {
                clid: 2,
                label: 'Sex',
                name: 'Sexta'
            },
            {
                clid: 2,
                label: 'Sab',
                name: 'Sábado'
            },
        ];

        let query = 'INSERT INTO calendarsDays (clid, label, name) ';
        query += 'VALUES (?,?,?);';

        for (let day of days) {
            let params = [];

            params.push(day.clid);
            params.push(day.label);
            params.push(day.name);

            this.results = await this.execQuery(query, params);
        }
        console.log('Tabela \'calendarsDays\' populada....OK.');

        return this.result;
    }

    /**
     * Popula a tabela 'calendarsMonths' com registros dos Meses dos Calendários padrões.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateMonthsTable() {
        console.log('Populando tabela \'calendarsMonths\'....');

        const months = [
            {
                clid: 1,
                label: 'Ionária',
                size: 45
            },
            {
                clid: 1,
                label: 'Hilmíria',
                size: 45
            },
            {
                clid: 1,
                label: 'Magníria',
                size: 45
            },
            {
                clid: 1,
                label: 'Ebrill',
                size: 45
            },
            {
                clid: 1,
                label: 'Baeldúria',
                size: 45
            },
            {
                clid: 1,
                label: 'Morigúria',
                size: 45
            },
            {
                clid: 1,
                label: 'Tydoníria',
                size: 45
            },
            {
                clid: 1,
                label: 'Truvadíria',
                size: 45
            },
            {
                clid: 2,
                label: 'Sam\'Hain',
                size: 45
            },
            {
                clid: 2,
                label: 'Yul\'Etide',
                size: 45
            },
            {
                clid: 2,
                label: 'Im\'Bolc',
                size: 45
            },
            {
                clid: 2,
                label: 'Os\'Tara',
                size: 45
            },
            {
                clid: 2,
                label: 'Bel\'Tane',
                size: 45
            },
            {
                clid: 2,
                label: 'Li\'Tha',
                size: 45
            },
            {
                clid: 2,
                label: 'Lam\'Mas',
                size: 45
            },
            {
                clid: 2,
                label: 'Mo\'Dron',
                size: 45
            },
        ];

        let query = 'INSERT INTO calendarsMonths (clid, label, size) ';
        query += 'VALUES (?,?,?);';

        for (let month of months) {
            let params = [];

            params.push(month.clid);
            params.push(month.label);
            params.push(month.size);

            this.results = await this.execQuery(query, params);
        }
        console.log('Tabela \'calendarsMonths\' populada....OK.');

        return this.result;
    }


    /**
     * Popula a tabela 'entryType' com registros de Tipos de Entradas.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateTomeTable() {
        console.log('Populando tabela \'tome\'....');

        const tomes = [
            {
                title: 'maps',
                label: 'Atlas',
                icon: 'fas fa-compass-drafting',
                enabled: true
            },
            {
                title: 'history',
                label: 'História',
                icon: 'fas fa-book',
                enabled: true
            },
            {
                title: 'politics',
                label: 'Política',
                icon: 'fas fa-crown',
                enabled: true
            },
            {
                title: 'economy',
                label: 'Economia',
                icon: 'fas fa-comments-dollar',
                enabled: true
            },
            {
                title: 'military',
                label: 'Militar',
                icon: 'fas fa-shield',
                enabled: true
            },
            {
                title: 'entity',
                label: 'Entidades',
                icon: 'fas fa-people-group',
                enabled: true
            },
            {
                title: 'ideologies',
                label: 'Ideologias',
                icon: 'fas fa-landmark',
                enabled: false
            }
        ];

        let query = 'INSERT INTO tome (title, label, icon, enabled) ';
        query += 'VALUES (?,?,?,?);';

        for (let tome of tomes) {
            let params = [];

            params.push(tome.title);
            params.push(tome.label);
            params.push(tome.icon);
            params.push(Number(tome.enabled));

            this.results = await this.execQuery(query, params);
        }
        console.log('Tabela \'tome\' populada....OK.');

        return this.result;
    }

    async populateChapterType() {
        console.log('Populando tabela \'chapterType\'....');

        const chapterTypes = [
            'Temporal',
            'Atemporal',
            'Material'
        ];

        let query = 'INSERT INTO chapterType (ctid, title) ';
        query += 'VALUES (?,?);';

        let idx = 0;
        for (let chapterType of chapterTypes) {
            let params = [];

            params.push(idx);
            params.push(chapterType);

            this.results = await this.execQuery(query, params);
            idx++;
        }

        console.log('Tabela \'chapterType\' populada....OK.');
        return this.result;
    }

    /**
     * Popula a tabela 'entryType' com registros de Tipos de Entradas.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateEntryTypeTable() {
        console.log('Populando tabela \'entryType\'....');

        const entryTypes = [
            {
                title: 'Artigo Genérico',
                icon: 'fas fa-newspaper',
                isMaterial: 0
            },
            {
                title: 'Boato',
                icon: 'fas fa-comments',
                isMaterial: 0
            },
            {
                title: 'Descoberta',
                icon: 'fas fa-book-open-reader',
                isMaterial: 0
            },
            {
                title: 'Evento',
                icon: 'fas fa-calendar-day',
                isMaterial: 0
            },
            {
                title: 'Relato',
                icon: 'fas fa-message',
                isMaterial: 0
            },
            {
                title: 'Documento',
                icon: 'fas fa-file',
                isMaterial: 1
            },
            {
                title: 'Objeto',
                icon: 'fas fa-hammer',
                isMaterial: 1
            },
            {
                title: 'Pessoa',
                icon: 'fas fa-user-large',
                isMaterial: 1
            }
        ];

        let query = 'INSERT INTO entryType (title, icon, isMaterial) ';
        query += 'VALUES (?,?,?);';

        for (let entryType of entryTypes) {
            let params = [];

            params.push(entryType.title);
            params.push(entryType.icon);
            params.push(entryType.isMaterial);

            this.results = await this.execQuery(query, params);
        }

        console.log('Tabela \'entryType\' populada....OK.');
        return this.result;
    }
    /**
     * Popula a tabela 'relevance' com registros de relevância de entradas.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi populada com sucesso, com o número de alterações.
     */
    async populateRelevanceTable() {
        console.log('Populando tabela \'relevance\'....');

        const relevances = [
            {
                title: 'Minor'
            },
            {
                title: 'Normal'
            },
            {
                title: 'Major'
            }
        ];

        let query = 'INSERT INTO relevance (title) ';
        query += 'VALUES (?);';

        for (let relevance of relevances) {
            let params = [];

            params.push(relevance.title);

            this.results = await this.execQuery(query, params);
        }

        console.log('Tabela \'relevance\' populada....OK.');
        return this.result;
    }

    /**
     * Popula a tabela 'settings' com um mapa padrão.
     * 
     * @returns {Promise<Object>} Uma promessa que informa as alterações realizadas no banco de dados.
     */
    async populateSettingsTable() {
        console.log('Populando tabela \'settings\'....');

        const hotkeys = [
            {
                type: 'action',
                key: 'Escape',
                label: 'Fechar/cancelar operação'
            },
            {
                type: 'action',
                key: 'Enter',
                label: 'Confirma operação'
            },
            {
                type: 'map',
                key: 'Ctrl + P',
                label: 'Desenha Polígono'
            },
            {
                type: 'map',
                key: 'Ctrl + C',
                label: 'Desenha Círculo'
            },
            {
                type: 'map',
                key: 'Ctrl + R',
                label: 'Desenha Retângulo'
            },
            {
                type: 'map',
                key: 'Ctrl + M',
                label: 'Insere Marcador'
            },
            {
                type: 'action',
                key: 'F1',
                label: 'Abrir Códex'
            },
            {
                type: 'action',
                key: 'F2',
                label: 'Abrir Linhas do Tempo'
            },
            {
                type: 'action',
                key: 'F9',
                label: 'Abre Gerenciador de Formas do Leaflet'
            },
            {
                type: 'action',
                key: 'F10',
                label: 'Abre Lista de Objetos do Leaflet'
            },
            {
                type: 'action',
                key: 'F12',
                label: 'Sobre o Uniforge'
            },
            {
                type: 'time',
                key: '<',
                label: 'Retrocede 1 Ano'
            },
            {
                type: 'time',
                key: 'Ctrl + <',
                label: 'Retrocede 10 Anos'
            },
            {
                type: 'time',
                key: '>',
                label: 'Avança 1 Ano'
            },
            {
                type: 'time',
                key: 'Ctrl + >',
                label: 'Avança 10 Ano'
            }
        ];

        const hotkeysStr = JSON.stringify({ ...hotkeys });

        const styles = [
            {
                tag: 'pathOptions',
                group: 'leafletStyle',
                value: "{\"fillColor\": \"var(--color-b)\",\"fillOpacity\": 0.5, \"color\": \"var(--dark-color-b)\",\"opacity\": 1,\"weight\": 5,\"dashArray\": \"0, 0\", \"line\":\"solid\", \"stroke\": true}",
            }
        ];

        let query = 'INSERT INTO settings (tag, \"group\", value) ';
        query += 'VALUES (?,?,?);';

        let params = [];
        params.push('hotkeys');
        params.push('misc');
        params.push(hotkeysStr);

        this.results = await this.execQuery(query, params);

        for (let style of styles) {
            params = [];

            params.push(style.tag);
            params.push(style.group);
            params.push(style.value);

            this.results = await this.execQuery(query, params);
        }

        console.log('Tabela \'settings\' populada....OK.');
        return this.result;
    }

    /**
     * Cria a tabela 'settings' no banco de dados.
     * 
     * Essa tabela é usada para armazenar configurações do sistema.
     * Cada configuração é identificada por um nome (tag) e pelo grupo ao qual pertence.
     * O valor da configuração é armazenado na coluna 'value'.
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi criada com sucesso, com o número de alterações.
     */
    async createSettingsTable() {
        let query = 'CREATE TABLE IF NOT EXISTS settings (tag VARCHAR(50) PRIMARY KEY NOT NULL,' +
            '\"group\" VARCHAR(50) NOT NULL,' +     // Grupo de configuração
            'value TEXT NOT NULL)';             // Valor da configuração

        this.results = await this.execQuery(query);
        console.log('Tabela \'settings\' criada....OK.');

        return this.result;
    }

    /** 
     * Cria a tabela 'calendars' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os calendários.
     * Cada calendário é identificado por um título (label) e um identificador (clid).
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi criada com sucesso, com o número de alterações.
     */
    async createCalendarTable() {
        const query = 'CREATE TABLE IF NOT EXISTS `calendars` (' +
            '`clid` INTEGER PRIMARY KEY AUTOINCREMENT,' +               // Identificador do Calendário.    
            '`wid` VARCHAR(16) NOT NULL,' +                             // Identificador do Mundo.
            '`label` TEXT NOT NULL,' +                                  // Título do calendário
            '`prefix` VARCHAR(50) NULL,' +                              // Descrição do Mundo.           
            '`suffix` VARCHAR(50) NULL,' +                              // Título do Mundo (Padrão 'Neutro').            
            'UNIQUE (`clid`,`wid`))';

        this.results = await this.execQuery(query);
        console.log('Tabela \'calendar\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'calendarsMonths' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os meses dos calendários.
     * Cada mês é identificado por um título (label) e o identificador do calendário ao qual pertence (clid).
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi criada com sucesso, com o número de alterações.
     */
    async createMonthsTable() {
        let query = 'CREATE TABLE IF NOT EXISTS calendarsMonths (' +
            'clmid INTEGER PRIMARY KEY AUTOINCREMENT,' +
            'clid INTEGER,' +
            'label TEXT,' +
            'size INTEGER NOT NULL DEFAULT 45)';           // Título do MÊS do calendário


        this.results = await this.execQuery(query);
        console.log('Tabela \'calendarsMonths\' criada....OK.');

        return this.result;
    }

    /**
     * Cria a tabela 'calendarsDays' no banco de dados.
     * 
     * Essa tabela é usada para armazenar informações sobre os dias dos calendários.
     * Cada dia é identificado por um título (label) e o identificador do calendário ao qual pertence (clid).
     * 
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi criada com sucesso, com o número de alterações.
     */
    async createDaysTable() {
        let query = 'CREATE TABLE IF NOT EXISTS calendarsDays (' +
            'cldid INTEGER PRIMARY KEY AUTOINCREMENT,' +
            'clid INTEGER,' +
            'label TEXT,' +         // Abreviação dos Dias da Semana do calendário.
            'name TEXT)';           // Nome completo dos Dias da Semana do calendário.      

        this.results = await this.execQuery(query);
        console.log('Tabela \'calendarsDays\' criada....OK.');

        return this.result;
    }


    /**
     * Apaga a tabela 'calendars'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteCalendarTable() {
        let query = 'DROP TABLE IF EXISTS calendars;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'calendarsMonths'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteMonthsTable() {
        let query = 'DROP TABLE IF EXISTS calendarsMonths;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'calendarsDays'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteDaysTable() {
        let query = 'DROP TABLE IF EXISTS calendarsDays;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'entryTypes'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteEntryTypeTable() {
        let query = 'DROP TABLE IF EXISTS entryTypes;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'relevance'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteRelevanceTable() {
        let query = 'DROP TABLE IF EXISTS relevance;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'worlds'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteWorldsTable() {
        let query = 'DROP TABLE IF EXISTS worlds;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'chapters'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteChapterTable() {
        let query = 'DROP TABLE IF EXISTS chapters;';
        this.results = await this.execQuery(query);

        return this.result;
    }


    /**
     * Apaga a tabela 'sections'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteSectionTable() {
        let query = 'DROP TABLE IF EXISTS sections;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'entries'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteEntryTable() {
        let query = 'DROP TABLE IF EXISTS entries;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'events'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteEventTable() {
        let query = 'DROP TABLE IF EXISTS events;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'lineageTree'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteLineageTreeTable() {
        let query = 'DROP TABLE IF EXISTS lineageTree;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'lineageType'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteLineageTypeTable() {
        let query = 'DROP TABLE IF EXISTS lineageType;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela '_lineageTreeEntries'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteLineageTreeEntriesTable() {
        let query = 'DROP TABLE IF EXISTS _lineageTreeEntries;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'maps'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteMapTable() {
        let query = 'DROP TABLE IF EXISTS maps;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'mapElements'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteMapElementsTable() {
        let query = 'DROP TABLE IF EXISTS mapElements;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'timeline'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteTimelineTable() {
        let query = 'DROP TABLE IF EXISTS timeline;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela '_timelineEvent'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteTimelineEventsTable() {
        let query = 'DROP TABLE IF EXISTS _timelineEvent;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela '_textImages'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteTextImagesTable() {
        let query = 'DROP TABLE IF EXISTS _textImages;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Apaga a tabela 'settings'.
     *
     * @async
     * @returns {Promise<Object>} Uma promessa que informa se a tabela foi apagada com sucesso, com o número de alterações.
     */
    async deleteSettingsTable() {
        let query = 'DROP TABLE IF EXISTS settings;';
        this.results = await this.execQuery(query);

        return this.result;
    }

    /**
     * Executa uma consulta SQL no banco de dados.
     * @param {string} query - A consulta SQL a ser executada.
     * @param {Array} [params=[]] - Parâmetros opcionais para a consulta.
     * @returns {Object} - Resultado da execução.
     * @throws {Error} - Caso ocorra algum erro no banco de dados.
     */
    async #execQuery(query, params = []) {
        try {
            // Verifica se a transação é única, nesse caso, limpa o estado atual.
            if (!this.transactionStarted) await this.clear();

            if (!query || query.isEmpty()) throw new Error('A consulta SQL não pode ser vazia.');

            let result = null;
            // É uma consulta com parâmetros.
            if (params.length > 0) {
                result = await uniforge.sql.exec(query, params);
            } else {
                result = await uniforge.sql.exec(query);
            }

            // Obtém os dados da Query recém-executada.
            result.data = this.getSQLTables(query);

            // Se houver alterações nas tabelas, sinalizar ao sistema que um documento foi alterado.
            if (result.changes > 0) await triggerHook('documentsChanged', result.data.table.name);

            // Retorna o resultado da consulta.
            return result;
        }
        catch (error) {
            throw error;
        }
    }

    /**
     * Valida se os dados de um Capítulo são válidos.
     * @param {Object} data - Dados do Capítulo a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se a Seção for válida.
     */
    validateChapter(data) {

        if (data.tome?.isEmpty())
            return 'É necessário informar um Tomo para o Capítulo.';
        if (data.title?.isEmpty())
            return 'É necessário informar um Título válido para o Capítulo.';
        if (data.icon?.isEmpty())
            return 'É necessário informar um Ícone válido para o Capítulo.';
        if (data.type === '0')
            return 'É necessário informar um Tipo válido o Capítulo.';

        return '';
    }

    /**
     * Valida se os dados de uma Seção são válidos.
     * @param {Object} data - Dados da Seção a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se a Seção for válida.
     */
    validateSection(data) {

        if (data.cid.isEmpty())
            return 'O identificador de Capítulo da Seção não pode ser vazio.';
        if (data.title.isEmpty())
            return 'É necessário informar um título válido para a Categoria.';

        return '';
    }

    /**
     * Valida se os dados de um Entrada são válidos.
     * @param {Object} entry - Dados da Entrada a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se a Entrada for válido.
     */
    validateEntry(entry) {

        if (entry.eid?.isEmpty())
            return 'O identificador da Entrada não pode ser vazio.';
        if (entry.sid?.isEmpty())
            return 'O identificador de Seção não pode ser vazio.';
        if (!entry.etid)
            return 'É necessário selecionar um Tipo de Entrada.';
        if (entry.title?.isEmpty())
            return 'É necessário informar um título válido para a Entrada.';
        if (entry.infoData) {
            for (let data of Object.values(entry.infoData)) {
                if (data.name.isEmpty()) {
                    return 'O nome do campo não pode ser vazio.';
                }

                if ((typeof (data.value) === 'string') && data.value.isEmpty())
                    return 'O valor do campo não pode ser vazio.';

                if ((data.value instanceof Object)) {
                    const items = Object.values(data.value);

                    if (items.length == 0)
                        return 'A lista do campo não pode estar vazia.';

                    for (let item of items) {
                        if (item.isEmpty())
                            return 'O item da lista do campo não pode ser vazia.';
                    }
                }
            }
        }

        return '';
    }

    /**
     * Valida se os dados de um Mapa são válidos.
     * @param {Object} map - Dados do Mapa a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se o Mapa for válido.
     */
    validateMap(map) {

        if (map.mid?.isEmpty())
            return 'O identificador do Mapa não pode ser vazio.';
        if (map.sid?.isEmpty())
            return 'O identificador de Seção não pode ser vazio.';
        if (!map.rawData)
            return 'É necessário informar uma Imagem para o Mapa.';
        if (map.ext?.isEmpty())
            return 'É necessário informar uma extensão válida para a Imagem do Mapa.';

        return '';
    }

    /**
     * Valida se os dados de um Evento são válidos.
     * @param {EntryEvent} event - Dados do Evento a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se o Evento for válido.
     */
    validateEvent(event) {
        if (event.sid?.isEmpty())
            return 'O identificador de Seção do Evento é inválido.';
        if (!event.etid)
            return 'É necessário selecionar um Tipo de Entrada para o Evento.';
        if (event.title?.isEmpty())
            return 'É necessário informar um título válido para o Evento.';
        if (!event.relevance)
            return 'É necessário informar a Relevância do Evento.';
        if (!event.calendar)
            return 'É necessário informar um Calendário válido para o Evento.';
        if (!event.date.start)
            return 'Um Evento deve informar uma data inicial.';
        return '';
    }

    /**
     * Valida se os dados de uma Linha do Tempo são válidos.
     * @param {Object} timeline - Dados da Linha do Tempo a ser validada.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se a Linha do Tempo for válida.
     */
    validateTimeline(timeline) {
        if (timeline.title?.isEmpty())
            return 'É necessário informar um título válido para a Linha do Tempo.';
        if (timeline.events.size < 1)
            return 'A Linha do Tempo deve conter pelo menos um Evento.';
        return '';
    }

    /**
     * Valida se os dados de um Evento de Linhagem são válidos.
     * @param {Object} data - Dados do Evento a ser validado.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se o Evento for válido.
     */
    validateLineage(data) {
        if (data.sid.isEmpty())
            return 'O identificador de Seção da Linhagem é inválido.';
        if (data.title.isEmpty())
            return 'É necessário informar um título válido para a Linhagem.';
        if (!data.founder)
            return 'É necessário informar o Fundador da Linhagem.';
        if (!data.tree)
            return 'É necessário informar o familyScript da Árvore da Linhagem.';

        return '';
    }

    /**
     * Valida se os dados de uma Entrada de Política são válidos.
     * @param {Object} data - Dados da Entrada a ser validada.
     * @returns {string} - Erro(s) encontrado(s) ou uma string vazia se a Entrada for válida.
     */
    validatePolitics(data) {

        if (data.sid.isEmpty())
            return 'O identificador de Seção da Entrada é inválido.';
        if (data.title.isEmpty())
            return 'É necessário informar um título válido para a Entrada.';
        if (!data.etid)
            return 'É necessário selecionar um Tipo de Entrada para a Entrada.';

        return '';
    }

    /**
     * Gera um identificador único aleatório (UUID) em formato de string de 16 caracteres.
     * @returns {string} O UUID gerado.
     */
    generateID() {
        return uniforge.utils.randomID();
    }

    buildUpdateSet(columns, updateOptions = {}) {
        const withNulls = updateOptions.withNulls || false;

        const updateSet = columns
            .filter(([label, value]) => label.trim() && (withNulls || typeof value !== 'undefined')) // Remove colunas ou valores vazios
            .map(([label, value]) => {
                if (value === undefined || value === '') value = null;

                if (typeof value === 'string') {
                    // Strings cercadas por aspas simples
                    return `${label} = '${value}'`;
                } else {
                    // Outros tipos (número, booleano, etc.) salvos diretamente
                    return `${label} = ${value}`;
                }
            })
            .join(' , '); // Junta tudo com ' , '
        return updateSet;
    }

    buildWhereClause(conditions) {
        const whereClause = conditions
            .filter(([column, value]) => column.trim() && !value.isEmpty()) // Remove colunas ou valores vazios
            .map(([column, value]) => `${column} = ${typeof value === 'string' ? `'${value}'` : value}`) // Formata cada dupla
            .join(' AND '); // Junta tudo com ' AND '
        return whereClause;
    }

    /**
     * Analisa uma query SQL e identifica as tabelas e estruturas utilizadas.
     *
     * A rotina reconhece:
     * - SELECT.
     * - INSERT.
     * - UPDATE.
     * - DELETE.
     * - JOINs.
     * - Aliases.
     * - Subqueries.
     * - Subqueries utilizadas no FROM.
     * - CTEs com WITH.
     * - WITH RECURSIVE.
     * - UNION.
     * - UNION ALL.
     * - Subqueries aninhadas.
     *
     * A análise é feita recursivamente, permitindo representar a estrutura
     * interna da consulta sem transformar CTEs ou subqueries em tabelas físicas.
     *
     * @param {string} query - Query SQL que será analisada.
     * @returns {{
     *     operation: string|null,
     *     table: {name: string, alias: string|null}|null,
     *     joins: Array<{
     *         name: string,
     *         alias: string|null
     *     }>,
     *     subqueries: Array<{
     *         alias: string|null,
     *         query: Object
     *     }>,
     *     ctes: Array<{
     *         name: string,
     *         alias: string|null,
     *         query: Object
     *     }>,
     *     unions: Array<{
     *         operator: string,
     *         query: Object
     *     }>
     * }} Resultado da análise da query.
    */
    getSQLTables(query) {
        /**
         * Cria a estrutura padrão utilizada pelo analisador.
         *
         * @returns {Object} Estrutura vazia da análise.
         */
        const createResult = () => ({
            operation: null,
            table: null,
            joins: [],
            subqueries: [],
            ctes: [],
            unions: []
        });

        /**
         * Analisa uma consulta recursivamente.
         *
         * @param {string} source - SQL a ser analisado.
         * @returns {Object} Resultado da análise.
         */
        const analyze = source => {
            const result = createResult();

            if (typeof source !== 'string' || !source.trim()) {
                return result;
            }

            let sql = removeComments(source).trim();

            sql = removeTrailingSemicolon(sql);

            /*
             * WITH precisa ser processado antes da operação principal.
             */
            if (/^WITH\b/i.test(sql)) {
                const withResult = parseCTEs(sql);

                result.ctes = withResult.ctes;
                sql = withResult.query;
            }

            /*
             * UNION precisa ser separado antes de analisarmos FROM e JOIN.
             */
            const unionParts = splitTopLevelUnions(sql);

            if (unionParts.length > 1) {
                const firstQuery = analyze(unionParts[0].query);

                result.operation = firstQuery.operation;
                result.table = firstQuery.table;
                result.joins = firstQuery.joins;
                result.subqueries = firstQuery.subqueries;
                result.ctes = [
                    ...result.ctes,
                    ...firstQuery.ctes
                ];

                result.unions = unionParts.slice(1).map(part => ({
                    operator: part.operator,
                    query: analyze(part.query)
                }));

                return result;
            }

            /*
             * Identifica a operação principal.
             */
            const operationMatch = sql.match(
                /^\s*(SELECT|INSERT|UPDATE|DELETE)\b/i
            );

            if (!operationMatch) {
                return result;
            }

            result.operation = operationMatch[1].toUpperCase();

            /*
             * Identifica a tabela principal.
             */
            result.table = parseMainTable(sql, result.operation);

            /*
             * Identifica JOINs.
             */
            result.joins = parseJoins(sql);

            /*
             * Identifica subqueries utilizadas no FROM.
             */
            result.subqueries = parseFromSubqueries(sql);

            /*
             * Identifica outras subqueries presentes na consulta.
             *
             * As subqueries que já estão no FROM são ignoradas aqui para
             * evitar que sejam adicionadas duas vezes.
             */
            const fromSubqueryRanges = getFromSubqueryRanges(sql);

            result.subqueries.push(
                ...parseOtherSubqueries(sql, fromSubqueryRanges)
            );

            return result;
        };

        /**
         * Remove comentários de bloco e comentários de linha.
         *
         * @param {string} source - SQL original.
         * @returns {string} SQL sem comentários.
         */
        const removeComments = source => {
            return source
                .replace(/\/\*[\s\S]*?\*\//g, ' ')
                .replace(/--[^\r\n]*/g, ' ');
        };

        /**
         * Remove o ponto e vírgula final da consulta.
         *
         * @param {string} source - SQL.
         * @returns {string} SQL sem ponto e vírgula final.
         */
        const removeTrailingSemicolon = source => {
            return source.replace(/;\s*$/, '');
        };

        /**
         * Remove delimitadores de identificadores SQL.
         *
         * @param {string} value - Identificador.
         * @returns {string|null} Identificador limpo.
         */
        const cleanIdentifier = value => {
            if (!value) {
                return null;
            }

            value = value.trim();

            if (
                (value.startsWith('"') && value.endsWith('"')) ||
                (value.startsWith('`') && value.endsWith('`')) ||
                (value.startsWith('[') && value.endsWith(']'))
            ) {
                return value.slice(1, -1);
            }

            return value;
        };

        /**
         * Extrai o nome da tabela e seu alias.
         *
         * @param {string} source - Trecho contendo uma tabela.
         * @returns {{name: string, alias: string|null}|null} Informações da tabela.
         */
        const parseTable = source => {
            if (!source) {
                return null;
            }

            const identifier =
                `(?:"[^"]+"|` +
                '`[^`]+`|' +
                `\\[[^\\]]+\\]|` +
                `[a-zA-Z_][\\w$]*)`;

            const tablePattern = new RegExp(
                `^(${identifier}(?:\\s*\\.\\s*${identifier})?)` +
                `(?:\\s+(?:AS\\s+)?(${identifier}))?`,
                'i'
            );

            const match = source.trim().match(tablePattern);

            if (!match) {
                return null;
            }

            return {
                name: match[1]
                    .split('.')
                    .map(cleanIdentifier)
                    .join('.'),
                alias: cleanIdentifier(match[2])
            };
        };

        /**
         * Localiza o fechamento do parêntese correspondente.
         *
         * Strings SQL são ignoradas para que parênteses existentes dentro
         * delas não alterem o nível estrutural.
         *
         * @param {string} source - SQL.
         * @param {number} openingIndex - Índice do parêntese de abertura.
         * @returns {number} Índice do parêntese correspondente ou -1.
         */
        const findMatchingParenthesis = (source, openingIndex) => {
            let depth = 0;
            let quote = null;

            for (let index = openingIndex; index < source.length; index++) {
                const char = source[index];

                if (quote) {
                    if (char === quote) {
                        /*
                         * Aspas duplicadas representam uma aspa literal
                         * dentro de strings SQL.
                         */
                        if (source[index + 1] === quote) {
                            index++;
                        } else {
                            quote = null;
                        }
                    }

                    continue;
                }

                if (
                    char === "'" ||
                    char === '"' ||
                    char === '`'
                ) {
                    quote = char;
                    continue;
                }

                if (char === '[') {
                    const closingIndex = source.indexOf(']', index + 1);

                    if (closingIndex !== -1) {
                        index = closingIndex;
                    }

                    continue;
                }

                if (char === '(') {
                    depth++;
                } else if (char === ')') {
                    depth--;

                    if (depth === 0) {
                        return index;
                    }
                }
            }

            return -1;
        };

        /**
         * Divide uma consulta nos operadores UNION existentes no nível
         * estrutural zero.
         *
         * @param {string} source - SQL.
         * @returns {Array<{operator: string, query: string}>} Partes da consulta.
         */
        const splitTopLevelUnions = source => {
            const parts = [];
            let start = 0;
            let depth = 0;
            let quote = null;

            for (let index = 0; index < source.length; index++) {
                const char = source[index];

                if (quote) {
                    if (char === quote) {
                        if (source[index + 1] === quote) {
                            index++;
                        } else {
                            quote = null;
                        }
                    }

                    continue;
                }

                if (
                    char === "'" ||
                    char === '"' ||
                    char === '`'
                ) {
                    quote = char;
                    continue;
                }

                if (char === '(') {
                    depth++;
                    continue;
                }

                if (char === ')') {
                    depth--;
                    continue;
                }

                if (depth !== 0) {
                    continue;
                }

                const match = source
                    .slice(index)
                    .match(/^UNION(?:\s+ALL)?\b/i);

                if (!match) {
                    continue;
                }

                const beforeUnion = source.slice(start, index).trim();

                if (beforeUnion) {
                    parts.push({
                        operator: parts.length === 0 ? null : parts.at(-1).operator,
                        query: beforeUnion
                    });
                }

                const operator = match[0]
                    .replace(/\s+/g, ' ')
                    .toUpperCase();

                parts.push({
                    operator,
                    query: ''
                });

                start = index + match[0].length;
                index = start - 1;
            }

            const finalQuery = source.slice(start).trim();

            if (parts.length === 0) {
                return [{
                    operator: null,
                    query: source.trim()
                }];
            }

            /*
             * O primeiro elemento contém apenas a consulta anterior ao
             * primeiro UNION.
             */
            const firstQuery = parts[0].query;

            const queries = [{
                operator: null,
                query: firstQuery
            }];

            let operator = null;

            for (let index = 1; index < parts.length; index++) {
                if (parts[index].operator) {
                    operator = parts[index].operator;
                    continue;
                }

                queries.push({
                    operator,
                    query: parts[index].query
                });
            }

            queries.push({
                operator,
                query: finalQuery
            });

            return queries.filter(part => part.query);
        };

        /**
         * Extrai a tabela principal de uma consulta.
         *
         * @param {string} source - SQL.
         * @param {string} operation - Operação SQL.
         * @returns {{name: string, alias: string|null}|null} Tabela principal.
         */
        const parseMainTable = (source, operation) => {
            let match;

            if (operation === 'SELECT') {
                match = source.match(
                    /\bFROM\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))?)(?:\s+(?:AS\s+)?([a-zA-Z_][\w$]*))?/i
                );
            }

            if (operation === 'INSERT') {
                match = source.match(
                    /\bINSERT(?:\s+OR\s+\w+)?\s+INTO\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))?)(?:\s+(?:AS\s+)?([a-zA-Z_][\w$]*))?/i
                );
            }

            if (operation === 'UPDATE') {
                match = source.match(
                    /\bUPDATE(?:\s+OR\s+\w+)?\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))?)(?:\s+(?:AS\s+)?([a-zA-Z_][\w$]*))?/i
                );
            }

            if (operation === 'DELETE') {
                match = source.match(
                    /\bDELETE\s+FROM\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*)(?:\s*\.\s*(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))?)(?:\s+(?:AS\s+)?([a-zA-Z_][\w$]*))?/i
                );
            }

            if (!match) {
                return null;
            }

            return {
                name: match[1]
                    .split('.')
                    .map(cleanIdentifier)
                    .join('.'),
                alias: cleanIdentifier(match[2])
            };
        };

        /**
         * Extrai todos os JOINs de uma consulta.
         *
         * @param {string} source - SQL.
         * @returns {Array<{name: string, alias: string|null}>} JOINs encontrados.
         */
        const parseJoins = source => {
            const joins = [];

            const identifier =
                `(?:"[^"]+"|` +
                '`[^`]+`|' +
                `\\[[^\\]]+\\]|` +
                `[a-zA-Z_][\\w$]*)`;

            const regex = new RegExp(
                `\\b(?:LEFT|RIGHT|FULL|INNER|OUTER|CROSS)?\\s*JOIN\\s+` +
                `(${identifier}(?:\\s*\\.\\s*${identifier})?)` +
                `(?:\\s+(?:AS\\s+)?(${identifier}))?`,
                'gi'
            );

            for (const match of source.matchAll(regex)) {
                joins.push({
                    name: match[1]
                        .split('.')
                        .map(cleanIdentifier)
                        .join('.'),
                    alias: cleanIdentifier(match[2])
                });
            }

            return joins;
        };

        /**
         * Extrai CTEs existentes em uma cláusula WITH.
         *
         * @param {string} source - SQL iniciado por WITH.
         * @returns {{
         *     ctes: Array<{
         *         name: string,
         *         alias: string|null,
         *         query: Object
         *     }>,
         *     query: string
         * }} CTEs e restante da consulta.
         */
        const parseCTEs = source => {
            const ctes = [];
            let index = 4;

            /*
             * WITH RECURSIVE.
             */
            const recursiveMatch = source
                .slice(index)
                .match(/^\s+RECURSIVE\b/i);

            if (recursiveMatch) {
                index += recursiveMatch[0].length;
            }

            while (index < source.length) {
                /*
                 * Ignora espaços e vírgulas entre CTEs.
                 */
                while (
                    index < source.length &&
                    /[\s,]/.test(source[index])
                ) {
                    index++;
                }

                const nameMatch = source
                    .slice(index)
                    .match(
                        /^((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][\w$]*))/
                    );

                if (!nameMatch) {
                    break;
                }

                const name = cleanIdentifier(nameMatch[1]);

                index += nameMatch[0].length;

                /*
                 * Uma CTE pode declarar nomes de colunas:
                 *
                 * WITH minha_cte(id, name) AS (...)
                 *
                 * Esses nomes não são aliases de tabela e, portanto,
                 * não fazem parte do resultado.
                 */
                while (/\s/.test(source[index] || '')) {
                    index++;
                }

                if (source[index] === '(') {
                    const closingColumns = findMatchingParenthesis(
                        source,
                        index
                    );

                    if (closingColumns === -1) {
                        break;
                    }

                    index = closingColumns + 1;
                }

                const asMatch = source
                    .slice(index)
                    .match(/^\s+AS\s*/i);

                if (!asMatch) {
                    break;
                }

                index += asMatch[0].length;

                while (/\s/.test(source[index] || '')) {
                    index++;
                }

                if (source[index] !== '(') {
                    break;
                }

                const closingIndex = findMatchingParenthesis(
                    source,
                    index
                );

                if (closingIndex === -1) {
                    break;
                }

                const cteQuery = source.slice(
                    index + 1,
                    closingIndex
                );

                ctes.push({
                    name,
                    alias: null,
                    query: analyze(cteQuery)
                });

                index = closingIndex + 1;

                while (/\s/.test(source[index] || '')) {
                    index++;
                }

                /*
                 * Se não houver vírgula, o WITH terminou e o restante
                 * corresponde à consulta principal.
                 */
                if (source[index] !== ',') {
                    break;
                }

                index++;
            }

            return {
                ctes,
                query: source.slice(index).trim()
            };
        };

        /**
         * Localiza subqueries presentes diretamente no FROM.
         *
         * @param {string} source - SQL.
         * @returns {Array<{
         *     alias: string|null,
         *     query: Object
         * }>} Subqueries encontradas.
         */
        const parseFromSubqueries = source => {
            const subqueries = [];

            const fromRegex = /\bFROM\s+/gi;
            const joinRegex = /\bJOIN\s+/gi;

            const positions = [
                ...source.matchAll(fromRegex),
                ...source.matchAll(joinRegex)
            ].sort((a, b) => a.index - b.index);

            for (const position of positions) {
                let index = position.index + position[0].length;

                while (/\s/.test(source[index] || '')) {
                    index++;
                }

                if (source[index] !== '(') {
                    continue;
                }

                const closingIndex = findMatchingParenthesis(
                    source,
                    index
                );

                if (closingIndex === -1) {
                    continue;
                }

                const inner = source.slice(
                    index + 1,
                    closingIndex
                ).trim();

                if (!/^(?:WITH\b|SELECT\b)/i.test(inner)) {
                    continue;
                }

                let aliasIndex = closingIndex + 1;

                while (/\s/.test(source[aliasIndex] || '')) {
                    aliasIndex++;
                }

                const aliasMatch = source
                    .slice(aliasIndex)
                    .match(
                        /^(?:AS\s+)?([a-zA-Z_][\w$]*)/i
                    );

                subqueries.push({
                    alias: aliasMatch
                        ? cleanIdentifier(aliasMatch[1])
                        : null,
                    query: analyze(inner)
                });
            }

            return subqueries;
        };

        /**
         * Obtém os intervalos ocupados pelas subqueries do FROM.
         *
         * @param {string} source - SQL.
         * @returns {Array<{start: number, end: number}>} Intervalos.
         */
        const getFromSubqueryRanges = source => {
            const ranges = [];

            const regex = /\b(?:FROM|JOIN)\s+/gi;

            for (const match of source.matchAll(regex)) {
                let index = match.index + match[0].length;

                while (/\s/.test(source[index] || '')) {
                    index++;
                }

                if (source[index] !== '(') {
                    continue;
                }

                const closingIndex = findMatchingParenthesis(
                    source,
                    index
                );

                if (closingIndex === -1) {
                    continue;
                }

                const inner = source.slice(
                    index + 1,
                    closingIndex
                );

                if (/^(?:WITH\b|SELECT\b)/i.test(inner.trim())) {
                    ranges.push({
                        start: index,
                        end: closingIndex
                    });
                }
            }

            return ranges;
        };

        /**
         * Extrai subqueries que não estão no FROM.
         *
         * @param {string} source - SQL.
         * @param {Array<{start: number, end: number}>} ignoredRanges - Regiões já processadas.
         * @returns {Array<{
         *     alias: string|null,
         *     query: Object
         * }>} Subqueries encontradas.
         */
        const parseOtherSubqueries = (source, ignoredRanges) => {
            const subqueries = [];

            for (let index = 0; index < source.length; index++) {
                if (source[index] !== '(') {
                    continue;
                }

                const ignored = ignoredRanges.some(
                    range =>
                        index >= range.start &&
                        index <= range.end
                );

                if (ignored) {
                    continue;
                }

                const closingIndex = findMatchingParenthesis(
                    source,
                    index
                );

                if (closingIndex === -1) {
                    continue;
                }

                const inner = source.slice(
                    index + 1,
                    closingIndex
                ).trim();

                if (!/^(?:WITH\b|SELECT\b)/i.test(inner)) {
                    continue;
                }

                subqueries.push({
                    alias: null,
                    query: analyze(inner)
                });

                index = closingIndex;
            }

            return subqueries;
        };

        return analyze(query);
    }

    /**
    * Recria o conjunto de dados (Set) baseado nos dados atuais do banco de dados.
    * 
    * @async
    * @returns {Promise<void>}
    */
    async rebuildDocs() {
        await uniforge.rebuildDocs();
    }
}