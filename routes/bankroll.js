/**
 * Bankroll Routes - Rotas de Gestão de Banca
 * Implementação completa com análises avançadas e recomendações
 */

const express = require('express');
const { BankrollSettings, BankrollSession } = require('../models');
const { authenticateToken, checkResourceOwnership } = require('../middleware/auth');
const BankrollManagementService = require('../services/bankrollManagementService');
const PremiumContentService = require('../services/premiumContentService');
const router = express.Router();

// Inicializar serviços
const bankrollService = new BankrollManagementService();
const premiumService = new PremiumContentService();

// POST /api/bankroll/save
router.post('/save', authenticateToken, async (req, res) => {
    try {
        const { settings } = req.body;
        const userId = req.user.id;
        
        // Validação básica
        if (!settings) {
            return res.status(400).json({
                error: 'Configurações são obrigatórias'
            });
        }
        
        const {
            initialBankroll,
            dailyLossLimit,
            currentStakes,
            currency = 'BRL',
            buyInMultiplier = 100,
            moveUpThreshold = 25,
            moveDownThreshold = 15,
            stopLossEnabled = true,
            autoStakeManagement = false,
            riskLevel = 'moderate',
            gameType = 'cash'
        } = settings;
        
        // Validação dos campos obrigatórios
        if (!initialBankroll || !dailyLossLimit || !currentStakes) {
            return res.status(400).json({
                error: 'Banca inicial, limite de perda diária e stakes atuais são obrigatórios'
            });
        }
        
        // Verificar se já existem configurações para o usuário
        let existingSettings = await BankrollSettings.findByUserId(userId);
        
        if (existingSettings) {
            // Atualizar configurações existentes
            await existingSettings.update({
                initialBankroll,
                dailyLossLimit,
                currentStakes,
                currency,
                buyInMultiplier,
                moveUpThreshold,
                moveDownThreshold,
                stopLossEnabled,
                autoStakeManagement,
                riskLevel,
                gameType
            });
            
            // Gerar recomendações atualizadas
            const sessions = await BankrollSession.findAll({ where: { userId } });
            const recommendations = bankrollService.calculateBankrollRecommendations(
                existingSettings.toJSON(), 
                sessions.map(s => s.toJSON())
            );
            
            res.json({
                message: 'Configurações de banca atualizadas com sucesso',
                settings: existingSettings.toJSON(),
                recommendations
            });
        } else {
            // Criar novas configurações
            const newSettings = await BankrollSettings.create({
                userId,
                initialBankroll,
                currentBankroll: initialBankroll, // Inicializar com a banca inicial
                dailyLossLimit,
                currentStakes,
                currency,
                buyInMultiplier,
                moveUpThreshold,
                moveDownThreshold,
                stopLossEnabled,
                autoStakeManagement,
                riskLevel,
                gameType
            });
            
            // Gerar recomendações iniciais
            const recommendations = bankrollService.calculateBankrollRecommendations(
                newSettings.toJSON(), 
                []
            );
            
            res.status(201).json({
                message: 'Configurações de banca criadas com sucesso',
                settings: newSettings.toJSON(),
                recommendations
            });
        }
        
    } catch (error) {
        console.error('Erro ao salvar configurações de banca:', error);
        
        if (error.name === 'SequelizeValidationError') {
            const validationErrors = error.errors.map(err => err.message);
            return res.status(400).json({
                error: 'Dados inválidos',
                details: validationErrors
            });
        }
        
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/load/:userId
router.get('/load/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        
        const settings = await BankrollSettings.findByUserId(userId);
        
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        res.json({
            settings: settings.toJSON()
        });
        
    } catch (error) {
        console.error('Erro ao carregar configurações de banca:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/stats/:userId
router.get('/stats/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        const { startDate, endDate, stakes } = req.query;
        
        // Buscar configurações de banca
        const settings = await BankrollSettings.findByUserId(userId);
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        // Buscar sessões
        const sessions = await BankrollSession.findByUserId(userId, {
            startDate,
            endDate,
            stakes
        });
        
        // Gerar análises usando o serviço avançado
        const recommendations = bankrollService.calculateBankrollRecommendations(
            settings.toJSON(), 
            sessions.map(s => s.toJSON())
        );
        
        // Buscar profit de hoje
        const todaysProfit = await BankrollSession.getTodaysProfit(userId);
        const dailyLossLimitReached = todaysProfit <= -settings.dailyLossLimit;
        
        // Gerar alertas
        const alerts = bankrollService.getBankrollAlerts(
            settings.toJSON(), 
            sessions.map(s => s.toJSON())
        );
        
        res.json({
            bankrollSettings: settings.toJSON(),
            analysis: recommendations,
            todaysProfit,
            dailyLossLimitReached,
            alerts
        });
        
    } catch (error) {
        console.error('Erro ao buscar estatísticas de banca:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/report/:userId
router.get('/report/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        const userTier = premiumService.getUserTier(userId);
        
        // Verificar se o usuário tem acesso a relatórios avançados
        if (!premiumService.hasFeatureAccess(userTier, 'bankrollAdvanced')) {
            const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'bankrollAdvanced');
            return res.status(403).json({
                error: 'Funcionalidade premium: Upgrade necessário para relatórios avançados',
                upgradeOptions: upgradeInfo
            });
        }
        
        // Buscar configurações e sessões
        const settings = await BankrollSettings.findByUserId(userId);
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        const sessions = await BankrollSession.findAll({ where: { userId } });
        
        // Gerar relatório completo
        const report = bankrollService.generatePerformanceReport(
            sessions.map(s => s.toJSON()),
            settings.toJSON()
        );
        
        res.json({
            report,
            message: 'Relatório de performance gerado com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/simulation/:userId
router.get('/simulation/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        const userTier = premiumService.getUserTier(userId);
        
        // Verificar se o usuário tem acesso a simulações
        if (!premiumService.hasFeatureAccess(userTier, 'bankrollAdvanced')) {
            const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'bankrollAdvanced');
            return res.status(403).json({
                error: 'Funcionalidade premium: Upgrade necessário para simulações',
                upgradeOptions: upgradeInfo
            });
        }
        
        // Buscar configurações e sessões
        const settings = await BankrollSettings.findByUserId(userId);
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        const sessions = await BankrollSession.findAll({ where: { userId } });
        
        // Gerar simulações
        const scenarios = bankrollService.simulateBankrollScenarios(
            settings.toJSON(),
            sessions.map(s => s.toJSON())
        );
        
        res.json({
            scenarios,
            message: 'Simulações geradas com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao gerar simulações:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/bankroll/session
router.post('/session', authenticateToken, async (req, res) => {
    try {
        const { sessionData } = req.body;
        const userId = req.user.id;
        
        // Validação básica
        if (!sessionData) {
            return res.status(400).json({
                error: 'Dados da sessão são obrigatórios'
            });
        }
        
        const {
            stakes,
            buyIn,
            cashOut,
            duration,
            handsPlayed,
            notes,
            sessionDate,
            tableType = 'cash',
            tableSize = 6
        } = sessionData;
        
        // Validação dos campos obrigatórios
        if (!stakes || buyIn === undefined || cashOut === undefined) {
            return res.status(400).json({
                error: 'Stakes, buy-in e cash-out são obrigatórios'
            });
        }
        
        // Criar sessão
        const session = await BankrollSession.create({
            userId,
            stakes,
            buyIn,
            cashOut,
            duration,
            handsPlayed,
            notes,
            sessionDate: sessionDate || new Date(),
            tableType,
            tableSize
        });
        
        // Atualizar banca atual nas configurações
        const settings = await BankrollSettings.findByUserId(userId);
        if (settings) {
            await settings.updateBankroll(session.profit);
            
            // Verificar se deve sugerir mudança de stakes (auto stake management)
            if (settings.autoStakeManagement) {
                const allSessions = await BankrollSession.findAll({ where: { userId } });
                const recommendations = bankrollService.calculateBankrollRecommendations(
                    settings.toJSON(),
                    allSessions.map(s => s.toJSON())
                );
                
                // Adicionar recomendações à resposta
                session.dataValues.stakeRecommendations = recommendations.recommendations;
            }
        }
        
        res.status(201).json({
            message: 'Sessão registrada com sucesso',
            session: {
                ...session.toJSON(),
                roi: session.getROI(),
                hourlyRate: session.getHourlyRate(),
                isWinning: session.isWinningSession()
            }
        });
        
    } catch (error) {
        console.error('Erro ao registrar sessão:', error);
        
        if (error.name === 'SequelizeValidationError') {
            const validationErrors = error.errors.map(err => err.message);
            return res.status(400).json({
                error: 'Dados inválidos',
                details: validationErrors
            });
        }
        
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/sessions/:userId
router.get('/sessions/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        const { page = 1, limit = 10, startDate, endDate, stakes } = req.query;
        
        const sessions = await BankrollSession.findByUserId(userId, {
            startDate,
            endDate,
            stakes,
            limit: parseInt(limit),
            offset: (page - 1) * limit
        });
        
        // Adicionar estatísticas calculadas para cada sessão
        const sessionsWithStats = sessions.map(session => ({
            ...session.toJSON(),
            roi: session.getROI(),
            hourlyRate: session.getHourlyRate(),
            isWinning: session.isWinningSession()
        }));
        
        // Contar total de sessões para paginação
        const totalSessions = await BankrollSession.count({
            where: { userId }
        });
        
        res.json({
            sessions: sessionsWithStats,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: totalSessions,
                pages: Math.ceil(totalSessions / limit)
            }
        });
        
    } catch (error) {
        console.error('Erro ao buscar sessões:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/sessions/today/:userId
router.get('/sessions/today/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        
        const todaysSessions = await BankrollSession.getTodaysSessions(userId);
        const todaysProfit = await BankrollSession.getTodaysProfit(userId);
        
        const sessionsWithStats = todaysSessions.map(session => ({
            ...session.toJSON(),
            roi: session.getROI(),
            hourlyRate: session.getHourlyRate(),
            isWinning: session.isWinningSession()
        }));
        
        res.json({
            sessions: sessionsWithStats,
            todaysProfit,
            sessionCount: todaysSessions.length
        });
        
    } catch (error) {
        console.error('Erro ao buscar sessões de hoje:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// PUT /api/bankroll/session/:sessionId
router.put('/session/:sessionId', authenticateToken, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { sessionData } = req.body;
        
        const session = await BankrollSession.findByPk(sessionId);
        
        if (!session) {
            return res.status(404).json({
                error: 'Sessão não encontrada'
            });
        }
        
        // Verificar se o usuário é o proprietário
        if (session.userId !== req.user.id) {
            return res.status(403).json({
                error: 'Acesso negado'
            });
        }
        
        // Calcular diferença de profit para atualizar a banca
        const oldProfit = parseFloat(session.profit);
        
        // Atualizar sessão
        await session.update(sessionData);
        
        // Atualizar banca atual nas configurações
        const newProfit = parseFloat(session.profit);
        const profitDifference = newProfit - oldProfit;
        
        const settings = await BankrollSettings.findByUserId(req.user.id);
        if (settings && profitDifference !== 0) {
            await settings.updateBankroll(profitDifference);
        }
        
        res.json({
            message: 'Sessão atualizada com sucesso',
            session: {
                ...session.toJSON(),
                roi: session.getROI(),
                hourlyRate: session.getHourlyRate(),
                isWinning: session.isWinningSession()
            }
        });
        
    } catch (error) {
        console.error('Erro ao atualizar sessão:', error);
        
        if (error.name === 'SequelizeValidationError') {
            const validationErrors = error.errors.map(err => err.message);
            return res.status(400).json({
                error: 'Dados inválidos',
                details: validationErrors
            });
        }
        
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// DELETE /api/bankroll/session/:sessionId
router.delete('/session/:sessionId', authenticateToken, async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        const session = await BankrollSession.findByPk(sessionId);
        
        if (!session) {
            return res.status(404).json({
                error: 'Sessão não encontrada'
            });
        }
        
        // Verificar se o usuário é o proprietário
        if (session.userId !== req.user.id) {
            return res.status(403).json({
                error: 'Acesso negado'
            });
        }
        
        // Reverter o profit da banca antes de excluir
        const settings = await BankrollSettings.findByUserId(req.user.id);
        if (settings) {
            await settings.updateBankroll(-parseFloat(session.profit));
        }
        
        await session.destroy();
        
        res.json({
            message: 'Sessão excluída com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao excluir sessão:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// PUT /api/bankroll/reset-bankroll
router.put('/reset-bankroll', authenticateToken, async (req, res) => {
    try {
        const { newBankroll } = req.body;
        const userId = req.user.id;
        
        if (!newBankroll || newBankroll < 0) {
            return res.status(400).json({
                error: 'Nova banca deve ser um valor positivo'
            });
        }
        
        const settings = await BankrollSettings.findByUserId(userId);
        
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        await settings.update({
            currentBankroll: newBankroll,
            initialBankroll: newBankroll
        });
        
        // Gerar novas recomendações
        const sessions = await BankrollSession.findAll({ where: { userId } });
        const recommendations = bankrollService.calculateBankrollRecommendations(
            settings.toJSON(),
            sessions.map(s => s.toJSON())
        );
        
        res.json({
            message: 'Banca resetada com sucesso',
            settings: settings.toJSON(),
            recommendations
        });
        
    } catch (error) {
        console.error('Erro ao resetar banca:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/alerts/:userId
router.get('/alerts/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        
        // Buscar configurações e sessões
        const settings = await BankrollSettings.findByUserId(userId);
        if (!settings) {
            return res.status(404).json({
                error: 'Configurações de banca não encontradas'
            });
        }
        
        const sessions = await BankrollSession.findAll({ where: { userId } });
        
        // Gerar alertas
        const alerts = bankrollService.getBankrollAlerts(
            settings.toJSON(),
            sessions.map(s => s.toJSON())
        );
        
        res.json({
            alerts,
            count: alerts.length
        });
        
    } catch (error) {
        console.error('Erro ao buscar alertas:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/bankroll/stakes-hierarchy
router.get('/stakes-hierarchy', async (req, res) => {
    try {
        const hierarchy = bankrollService.stakesHierarchy;
        const riskLevels = bankrollService.riskLevels;
        const gameTypes = bankrollService.gameTypes;
        
        res.json({
            stakesHierarchy: hierarchy,
            riskLevels,
            gameTypes
        });
        
    } catch (error) {
        console.error('Erro ao buscar hierarquia de stakes:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

module.exports = router;
