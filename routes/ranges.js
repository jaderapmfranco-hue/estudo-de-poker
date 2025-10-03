/**
 * Ranges Routes - Rotas de Ranges
 * Implementação completa com conteúdo premium e ranges GTO
 */

const express = require('express');
const { Range } = require('../models');
const { authenticateToken, checkResourceOwnership } = require('../middleware/auth');
const PremiumContentService = require('../services/premiumContentService');
const router = express.Router();

// Inicializar serviço de conteúdo premium
const premiumService = new PremiumContentService();

// POST /api/ranges/save
router.post('/save', authenticateToken, async (req, res) => {
    try {
        const { filters, rangeData, name, description } = req.body;
        const userId = req.user.id;
        const userTier = premiumService.getUserTier(userId);
        
        // Validação básica
        if (!filters || !rangeData) {
            return res.status(400).json({
                error: 'Filtros e dados do range são obrigatórios'
            });
        }
        
        // Verificar limite de ranges salvos
        const currentRangeCount = await Range.count({ where: { userId } });
        if (!premiumService.checkUsageLimit(userTier, 'rangesSaved', currentRangeCount)) {
            const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'maxRangesSaved');
            return res.status(403).json({
                error: 'Limite de ranges salvos atingido',
                currentLimit: premiumService.subscriptionTiers[userTier].limits.rangesSaved,
                upgradeOptions: upgradeInfo
            });
        }
        
        const { stack, position, actionContext } = filters;
        
        if (!stack || !position || !actionContext) {
            return res.status(400).json({
                error: 'Stack, posição e contexto da ação são obrigatórios'
            });
        }
        
        // Verificar se já existe um range para essa combinação
        let existingRange = await Range.findByFilters(userId, filters);
        
        if (existingRange) {
            // Atualizar range existente
            await existingRange.update({
                rangeData,
                name: name || existingRange.name,
                description: description || existingRange.description
            });
            
            // Adicionar estatísticas do range
            const stats = premiumService.getRangeStatistics(existingRange.rangeData);
            
            res.json({
                message: 'Range atualizado com sucesso',
                range: {
                    ...existingRange.toJSON(),
                    statistics: stats
                }
            });
        } else {
            // Criar novo range
            const newRange = await Range.create({
                userId,
                stack,
                position,
                actionContext,
                rangeData,
                name,
                description
            });
            
            // Adicionar estatísticas do range
            const stats = premiumService.getRangeStatistics(newRange.rangeData);
            
            res.status(201).json({
                message: 'Range salvo com sucesso',
                range: {
                    ...newRange.toJSON(),
                    statistics: stats
                }
            });
        }
        
    } catch (error) {
        console.error('Erro ao salvar range:', error);
        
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

// POST /api/ranges/load/:userId
router.post('/load/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const { filters } = req.body;
        const userId = req.params.userId;
        
        // Validação básica
        if (!filters) {
            return res.status(400).json({
                error: 'Filtros são obrigatórios'
            });
        }
        
        const range = await Range.findByFilters(userId, filters);
        
        if (!range) {
            return res.status(404).json({
                error: 'Range não encontrado'
            });
        }
        
        // Adicionar estatísticas do range
        const stats = premiumService.getRangeStatistics(range.rangeData);
        
        res.json({
            range: {
                ...range.toJSON(),
                statistics: stats
            },
            rangeData: range.rangeData,
            filters
        });
        
    } catch (error) {
        console.error('Erro ao carregar range:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/ranges/base-gto
router.post('/base-gto', async (req, res) => {
    try {
        const { filters } = req.body;
        const userTier = req.user ? premiumService.getUserTier(req.user.id) : 'free';
        
        // Validação básica
        if (!filters) {
            return res.status(400).json({
                error: 'Filtros são obrigatórios'
            });
        }
        
        const { stack, position, actionContext } = filters;
        
        try {
            // Usar o serviço premium para obter o range GTO
            const rangeData = premiumService.getGTORange(userTier, stack, position, actionContext);
            
            if (!rangeData) {
                return res.status(404).json({
                    error: 'Range GTO não encontrado para os filtros especificados',
                    availableRanges: premiumService.getAvailableRanges(userTier).map(r => r.key)
                });
            }
            
            // Adicionar estatísticas do range
            const stats = premiumService.getRangeStatistics(rangeData);
            
            res.json({
                rangeData,
                statistics: stats,
                source: 'gto-premium',
                filters,
                userTier,
                message: 'Range GTO carregado com sucesso'
            });
            
        } catch (premiumError) {
            // Se for erro de acesso premium, retornar informações de upgrade
            if (premiumError.message.includes('Upgrade')) {
                const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'fullGTORanges');
                return res.status(403).json({
                    error: premiumError.message,
                    upgradeOptions: upgradeInfo,
                    currentTier: userTier
                });
            }
            throw premiumError;
        }
        
    } catch (error) {
        console.error('Erro ao carregar range GTO:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/ranges/available
router.get('/available', async (req, res) => {
    try {
        const userTier = req.user ? premiumService.getUserTier(req.user.id) : 'free';
        const availableRanges = premiumService.getAvailableRanges(userTier);
        
        res.json({
            ranges: availableRanges,
            userTier,
            subscriptionInfo: premiumService.getSubscriptionInfo(userTier)
        });
        
    } catch (error) {
        console.error('Erro ao listar ranges disponíveis:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/ranges/compare
router.post('/compare', authenticateToken, async (req, res) => {
    try {
        const { range1, range2 } = req.body;
        const userTier = premiumService.getUserTier(req.user.id);
        
        if (!range1 || !range2) {
            return res.status(400).json({
                error: 'Dois ranges são necessários para comparação'
            });
        }
        
        try {
            const comparison = premiumService.compareRanges(range1, range2, userTier);
            
            res.json({
                comparison,
                message: 'Comparação realizada com sucesso'
            });
            
        } catch (premiumError) {
            if (premiumError.message.includes('premium')) {
                const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'rangeComparison');
                return res.status(403).json({
                    error: premiumError.message,
                    upgradeOptions: upgradeInfo
                });
            }
            throw premiumError;
        }
        
    } catch (error) {
        console.error('Erro ao comparar ranges:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/ranges/analyze
router.post('/analyze', authenticateToken, async (req, res) => {
    try {
        const { rangeData } = req.body;
        const userTier = premiumService.getUserTier(req.user.id);
        
        if (!premiumService.hasFeatureAccess(userTier, 'rangeAnalyzer')) {
            const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'rangeAnalyzer');
            return res.status(403).json({
                error: 'Funcionalidade premium: Upgrade necessário para análise de ranges',
                upgradeOptions: upgradeInfo
            });
        }
        
        if (!rangeData) {
            return res.status(400).json({
                error: 'Dados do range são obrigatórios'
            });
        }
        
        const statistics = premiumService.getRangeStatistics(rangeData);
        
        if (!statistics) {
            return res.status(400).json({
                error: 'Dados do range inválidos'
            });
        }
        
        res.json({
            statistics,
            message: 'Análise realizada com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao analisar range:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/ranges/training/scenario
router.post('/training/scenario', async (req, res) => {
    try {
        const { difficulty = 'medium' } = req.body;
        const userTier = req.user ? premiumService.getUserTier(req.user.id) : 'free';
        
        try {
            const scenario = premiumService.generateTrainingScenario(userTier, difficulty);
            
            res.json({
                scenario,
                message: 'Cenário de treino gerado com sucesso'
            });
            
        } catch (premiumError) {
            if (premiumError.message.includes('negado')) {
                const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'basicTraining');
                return res.status(403).json({
                    error: premiumError.message,
                    upgradeOptions: upgradeInfo
                });
            }
            throw premiumError;
        }
        
    } catch (error) {
        console.error('Erro ao gerar cenário de treino:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/ranges/training/validate
router.post('/training/validate', async (req, res) => {
    try {
        const { scenario, selectedHand, selectedAction } = req.body;
        const userTier = req.user ? premiumService.getUserTier(req.user.id) : 'free';
        
        if (!scenario || !selectedHand || !selectedAction) {
            return res.status(400).json({
                error: 'Cenário, mão selecionada e ação são obrigatórios'
            });
        }
        
        const validation = premiumService.validateTrainingAnswer(
            scenario, 
            selectedHand, 
            selectedAction, 
            userTier
        );
        
        res.json({
            validation,
            message: 'Resposta validada com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao validar resposta de treino:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// DELETE /api/ranges/clear/:userId
router.delete('/clear/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        
        // Excluir todos os ranges do usuário
        const deletedCount = await Range.destroy({
            where: { userId }
        });
        
        res.json({
            message: `${deletedCount} range(s) foram excluído(s) com sucesso`,
            deletedCount
        });
        
    } catch (error) {
        console.error('Erro ao limpar ranges:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/ranges/list/:userId
router.get('/list/:userId', authenticateToken, checkResourceOwnership('userId'), async (req, res) => {
    try {
        const userId = req.params.userId;
        const { page = 1, limit = 20 } = req.query;
        
        const offset = (page - 1) * limit;
        
        const { count, rows: ranges } = await Range.findAndCountAll({
            where: { userId },
            order: [['updatedAt', 'DESC']],
            limit: parseInt(limit),
            offset: parseInt(offset)
        });
        
        // Adicionar estatísticas para cada range
        const rangesWithStats = ranges.map(range => {
            const stats = premiumService.getRangeStatistics(range.rangeData);
            return {
                ...range.toJSON(),
                handCount: range.getHandCount(),
                actionBreakdown: range.getActionBreakdown(),
                statistics: stats
            };
        });
        
        res.json({
            ranges: rangesWithStats,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count,
                pages: Math.ceil(count / limit)
            }
        });
        
    } catch (error) {
        console.error('Erro ao listar ranges:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/ranges/:rangeId
router.get('/:rangeId', authenticateToken, async (req, res) => {
    try {
        const { rangeId } = req.params;
        
        const range = await Range.findByPk(rangeId, {
            include: [{
                model: require('../models').User,
                as: 'user',
                attributes: ['id', 'name']
            }]
        });
        
        if (!range) {
            return res.status(404).json({
                error: 'Range não encontrado'
            });
        }
        
        // Verificar se o usuário tem permissão para ver este range
        if (range.userId !== req.user.id && !range.isPublic) {
            return res.status(403).json({
                error: 'Acesso negado'
            });
        }
        
        // Adicionar estatísticas do range
        const stats = premiumService.getRangeStatistics(range.rangeData);
        
        res.json({
            range: {
                ...range.toJSON(),
                handCount: range.getHandCount(),
                actionBreakdown: range.getActionBreakdown(),
                statistics: stats
            }
        });
        
    } catch (error) {
        console.error('Erro ao buscar range:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// PUT /api/ranges/:rangeId
router.put('/:rangeId', authenticateToken, async (req, res) => {
    try {
        const { rangeId } = req.params;
        const { rangeData, name, description, isPublic } = req.body;
        
        const range = await Range.findByPk(rangeId);
        
        if (!range) {
            return res.status(404).json({
                error: 'Range não encontrado'
            });
        }
        
        // Verificar se o usuário é o proprietário
        if (range.userId !== req.user.id) {
            return res.status(403).json({
                error: 'Acesso negado'
            });
        }
        
        // Verificar se o usuário tem acesso a ranges privados
        const userTier = premiumService.getUserTier(req.user.id);
        if (isPublic === false && !premiumService.hasFeatureAccess(userTier, 'privateRanges')) {
            const upgradeInfo = premiumService.getUpgradeInfo(userTier, 'privateRanges');
            return res.status(403).json({
                error: 'Funcionalidade premium: Upgrade necessário para ranges privados',
                upgradeOptions: upgradeInfo
            });
        }
        
        // Atualizar range
        await range.update({
            rangeData: rangeData || range.rangeData,
            name: name !== undefined ? name : range.name,
            description: description !== undefined ? description : range.description,
            isPublic: isPublic !== undefined ? isPublic : range.isPublic
        });
        
        // Adicionar estatísticas do range
        const stats = premiumService.getRangeStatistics(range.rangeData);
        
        res.json({
            message: 'Range atualizado com sucesso',
            range: {
                ...range.toJSON(),
                handCount: range.getHandCount(),
                actionBreakdown: range.getActionBreakdown(),
                statistics: stats
            }
        });
        
    } catch (error) {
        console.error('Erro ao atualizar range:', error);
        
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

// DELETE /api/ranges/:rangeId
router.delete('/:rangeId', authenticateToken, async (req, res) => {
    try {
        const { rangeId } = req.params;
        
        const range = await Range.findByPk(rangeId);
        
        if (!range) {
            return res.status(404).json({
                error: 'Range não encontrado'
            });
        }
        
        // Verificar se o usuário é o proprietário
        if (range.userId !== req.user.id) {
            return res.status(403).json({
                error: 'Acesso negado'
            });
        }
        
        await range.destroy();
        
        res.json({
            message: 'Range excluído com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao excluir range:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/ranges/public/list
router.get('/public/list', async (req, res) => {
    try {
        const { page = 1, limit = 20, stack, position, actionContext } = req.query;
        const offset = (page - 1) * limit;
        
        const whereClause = { isPublic: true };
        
        if (stack) whereClause.stack = stack;
        if (position) whereClause.position = position;
        if (actionContext) whereClause.actionContext = actionContext;
        
        const { count, rows: ranges } = await Range.findAndCountAll({
            where: whereClause,
            include: [{
                model: require('../models').User,
                as: 'user',
                attributes: ['id', 'name']
            }],
            order: [['updatedAt', 'DESC']],
            limit: parseInt(limit),
            offset: parseInt(offset)
        });
        
        const rangesWithStats = ranges.map(range => {
            const stats = premiumService.getRangeStatistics(range.rangeData);
            return {
                ...range.toJSON(),
                handCount: range.getHandCount(),
                actionBreakdown: range.getActionBreakdown(),
                statistics: stats
            };
        });
        
        res.json({
            ranges: rangesWithStats,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count,
                pages: Math.ceil(count / limit)
            }
        });
        
    } catch (error) {
        console.error('Erro ao listar ranges públicos:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

module.exports = router;
