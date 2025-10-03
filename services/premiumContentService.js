/**
 * Premium Content Service - Serviço de Conteúdo Premium
 * Gerencia ranges GTO, funcionalidades avançadas e controle de acesso
 */

const GTORanges = require('../data/gto-ranges/gtoRanges');

class PremiumContentService {
    constructor() {
        this.gtoRanges = new GTORanges();
        this.premiumFeatures = this.initializePremiumFeatures();
        this.subscriptionTiers = this.initializeSubscriptionTiers();
    }

    initializePremiumFeatures() {
        return {
            // Funcionalidades básicas (gratuitas)
            basic: {
                rangeEditor: true,
                basicTraining: true,
                limitedGTORanges: true, // Apenas alguns ranges básicos
                bankrollBasic: true,
                maxRangesSaved: 5
            },
            
            // Funcionalidades premium
            premium: {
                rangeEditor: true,
                advancedTraining: true,
                fullGTORanges: true, // Todos os ranges GTO
                rangeAnalyzer: true,
                equityCalculator: true,
                handHistoryAnalysis: true,
                bankrollAdvanced: true,
                customRangeImport: true,
                rangeComparison: true,
                trainingStatistics: true,
                maxRangesSaved: 100,
                exportRanges: true,
                privateRanges: true
            },
            
            // Funcionalidades pro
            pro: {
                rangeEditor: true,
                advancedTraining: true,
                fullGTORanges: true,
                rangeAnalyzer: true,
                equityCalculator: true,
                handHistoryAnalysis: true,
                bankrollAdvanced: true,
                customRangeImport: true,
                rangeComparison: true,
                trainingStatistics: true,
                solverIntegration: true,
                customGTOSolutions: true,
                apiAccess: true,
                prioritySupport: true,
                maxRangesSaved: -1, // Ilimitado
                exportRanges: true,
                privateRanges: true,
                teamCollaboration: true
            }
        };
    }

    initializeSubscriptionTiers() {
        return {
            free: {
                name: 'Gratuito',
                price: 0,
                currency: 'BRL',
                period: 'month',
                features: this.premiumFeatures.basic,
                limits: {
                    rangesSaved: 5,
                    trainingSessionsPerDay: 10,
                    gtoRangesAccess: 'limited'
                }
            },
            
            premium: {
                name: 'Premium',
                price: 29.90,
                currency: 'BRL',
                period: 'month',
                features: this.premiumFeatures.premium,
                limits: {
                    rangesSaved: 100,
                    trainingSessionsPerDay: -1, // Ilimitado
                    gtoRangesAccess: 'full'
                }
            },
            
            pro: {
                name: 'Profissional',
                price: 79.90,
                currency: 'BRL',
                period: 'month',
                features: this.premiumFeatures.pro,
                limits: {
                    rangesSaved: -1, // Ilimitado
                    trainingSessionsPerDay: -1, // Ilimitado
                    gtoRangesAccess: 'full',
                    apiCallsPerMonth: 10000
                }
            }
        };
    }

    // Verificar se o usuário tem acesso a uma funcionalidade
    hasFeatureAccess(userTier, featureName) {
        const tier = this.subscriptionTiers[userTier] || this.subscriptionTiers.free;
        return tier.features[featureName] || false;
    }

    // Obter range GTO baseado no nível de acesso do usuário
    getGTORange(userTier, stack, position, actionContext, specificContext = null) {
        // Verificar se o usuário tem acesso aos ranges GTO
        if (!this.hasFeatureAccess(userTier, 'limitedGTORanges') && 
            !this.hasFeatureAccess(userTier, 'fullGTORanges')) {
            throw new Error('Acesso negado: Upgrade necessário para acessar ranges GTO');
        }

        // Para usuários gratuitos, limitar acesso apenas a alguns ranges básicos
        if (userTier === 'free' || !userTier) {
            const allowedRanges = this.getBasicGTORanges();
            const key = this.generateRangeKey(stack, position, actionContext, specificContext);
            
            if (!allowedRanges.includes(key)) {
                throw new Error('Range premium: Upgrade para Premium para acessar este range');
            }
        }

        return this.gtoRanges.getRange(stack, position, actionContext, specificContext);
    }

    // Ranges básicos disponíveis para usuários gratuitos
    getBasicGTORanges() {
        return [
            '40bb_utg_rfi',
            '40bb_btn_rfi',
            '40bb_sb_rfi',
            '25bb_utg_rfi',
            '25bb_btn_rfi',
            '15bb_utg_shove',
            '15bb_btn_shove',
            '10bb_utg_shove'
        ];
    }

    // Obter todos os ranges disponíveis baseado no nível do usuário
    getAvailableRanges(userTier) {
        const allRanges = this.gtoRanges.getAvailableRanges();
        
        if (userTier === 'free' || !userTier) {
            const basicRanges = this.getBasicGTORanges();
            return allRanges.filter(range => basicRanges.includes(range.key));
        }
        
        return allRanges;
    }

    // Verificar limites de uso
    checkUsageLimit(userTier, limitType, currentUsage) {
        const tier = this.subscriptionTiers[userTier] || this.subscriptionTiers.free;
        const limit = tier.limits[limitType];
        
        if (limit === -1) return true; // Ilimitado
        
        return currentUsage < limit;
    }

    // Obter informações de upgrade
    getUpgradeInfo(currentTier, targetFeature) {
        const recommendations = [];
        
        // Verificar qual tier tem a funcionalidade desejada
        Object.entries(this.subscriptionTiers).forEach(([tierName, tierInfo]) => {
            if (tierInfo.features[targetFeature] && tierName !== currentTier) {
                recommendations.push({
                    tier: tierName,
                    name: tierInfo.name,
                    price: tierInfo.price,
                    currency: tierInfo.currency,
                    period: tierInfo.period,
                    hasFeature: true
                });
            }
        });
        
        return recommendations.sort((a, b) => a.price - b.price);
    }

    // Gerar chave única para range
    generateRangeKey(stack, position, actionContext, specificContext = null) {
        if (specificContext) {
            return `${stack}_${specificContext}`;
        }
        return `${stack}_${position}_${actionContext}`;
    }

    // Obter estatísticas de range
    getRangeStatistics(rangeData) {
        if (!rangeData || typeof rangeData !== 'object') {
            return null;
        }

        const totalHands = 169; // Total de mãos no poker
        const actionCounts = {
            fold: 0, call: 0, raise: 0, '3b': 0, '4b': 0, shove: 0
        };

        Object.values(rangeData).forEach(action => {
            if (actionCounts.hasOwnProperty(action)) {
                actionCounts[action]++;
            }
        });

        const handsInRange = Object.keys(rangeData).length;
        const vpip = ((handsInRange - actionCounts.fold) / totalHands) * 100;
        const pfr = ((actionCounts.raise + actionCounts['3b'] + actionCounts['4b'] + actionCounts.shove) / totalHands) * 100;
        const threeBetFreq = (actionCounts['3b'] / totalHands) * 100;

        return {
            totalHands: handsInRange,
            totalPossibleHands: totalHands,
            rangePercentage: (handsInRange / totalHands) * 100,
            vpip: vpip,
            pfr: pfr,
            threeBetFrequency: threeBetFreq,
            actionBreakdown: actionCounts,
            actionPercentages: Object.fromEntries(
                Object.entries(actionCounts).map(([action, count]) => [
                    action, 
                    ((count / totalHands) * 100).toFixed(1)
                ])
            )
        };
    }

    // Comparar dois ranges
    compareRanges(range1, range2, userTier) {
        if (!this.hasFeatureAccess(userTier, 'rangeComparison')) {
            throw new Error('Funcionalidade premium: Upgrade para acessar comparação de ranges');
        }

        const stats1 = this.getRangeStatistics(range1);
        const stats2 = this.getRangeStatistics(range2);

        if (!stats1 || !stats2) {
            throw new Error('Dados de range inválidos para comparação');
        }

        const comparison = {
            range1Stats: stats1,
            range2Stats: stats2,
            differences: {
                vpipDiff: stats2.vpip - stats1.vpip,
                pfrDiff: stats2.pfr - stats1.pfr,
                threeBetDiff: stats2.threeBetFrequency - stats1.threeBetFrequency,
                rangeSizeDiff: stats2.rangePercentage - stats1.rangePercentage
            },
            handDifferences: this.getHandDifferences(range1, range2)
        };

        return comparison;
    }

    // Obter diferenças específicas entre mãos
    getHandDifferences(range1, range2) {
        const allHands = this.getAllPokerHands();
        const differences = {
            onlyInRange1: [],
            onlyInRange2: [],
            differentActions: []
        };

        allHands.forEach(hand => {
            const action1 = range1[hand];
            const action2 = range2[hand];

            if (action1 && !action2) {
                differences.onlyInRange1.push({ hand, action: action1 });
            } else if (action2 && !action1) {
                differences.onlyInRange2.push({ hand, action: action2 });
            } else if (action1 && action2 && action1 !== action2) {
                differences.differentActions.push({ 
                    hand, 
                    range1Action: action1, 
                    range2Action: action2 
                });
            }
        });

        return differences;
    }

    // Obter todas as mãos de poker
    getAllPokerHands() {
        return [
            "AA", "AKs", "AQs", "AJs", "ATs", "A9s", "A8s", "A7s", "A6s", "A5s", "A4s", "A3s", "A2s",
            "AKo", "KK", "KQs", "KJs", "KTs", "K9s", "K8s", "K7s", "K6s", "K5s", "K4s", "K3s", "K2s",
            "AQo", "KQo", "QQ", "QJs", "QTs", "Q9s", "Q8s", "Q7s", "Q6s", "Q5s", "Q4s", "Q3s", "Q2s",
            "AJo", "KJo", "QJo", "JJ", "JTs", "J9s", "J8s", "J7s", "J6s", "J5s", "J4s", "J3s", "J2s",
            "ATo", "KTo", "QTo", "JTo", "TT", "T9s", "T8s", "T7s", "T6s", "T5s", "T4s", "T3s", "T2s",
            "A9o", "K9o", "Q9o", "J9o", "T9o", "99", "98s", "97s", "96s", "95s", "94s", "93s", "92s",
            "A8o", "K8o", "Q8o", "J8o", "T8o", "98o", "88", "87s", "86s", "85s", "84s", "83s", "82s",
            "A7o", "K7o", "Q7o", "J7o", "T7o", "97o", "87o", "77", "76s", "75s", "74s", "73s", "72s",
            "A6o", "K6o", "Q6o", "J6o", "T6o", "96o", "86o", "76o", "66", "65s", "64s", "63s", "62s",
            "A5o", "K5o", "Q5o", "J5o", "T5o", "95o", "85o", "75o", "65o", "55", "54s", "53s", "52s",
            "A4o", "K4o", "Q4o", "J4o", "T4o", "94o", "84o", "74o", "64o", "54o", "44", "43s", "42s",
            "A3o", "K3o", "Q3o", "J3o", "T3o", "93o", "83o", "73o", "63o", "53o", "43o", "33", "32s",
            "A2o", "K2o", "Q2o", "J2o", "T2o", "92o", "82o", "72o", "62o", "52o", "42o", "32o", "22"
        ];
    }

    // Gerar cenário de treino baseado no nível do usuário
    generateTrainingScenario(userTier, difficulty = 'medium') {
        if (!this.hasFeatureAccess(userTier, 'basicTraining') && 
            !this.hasFeatureAccess(userTier, 'advancedTraining')) {
            throw new Error('Acesso negado: Funcionalidade de treino não disponível');
        }

        const scenarios = this.getTrainingScenarios(userTier, difficulty);
        const randomScenario = scenarios[Math.floor(Math.random() * scenarios.length)];
        
        return randomScenario;
    }

    // Obter cenários de treino baseados no nível
    getTrainingScenarios(userTier, difficulty) {
        const basicScenarios = [
            {
                position: 'btn',
                action: 'rfi',
                stack: '40bb',
                description: 'Você está no Button com 40BB. Ação para você.',
                difficulty: 'easy'
            },
            {
                position: 'sb',
                action: 'rfi',
                stack: '40bb',
                description: 'Você está no Small Blind com 40BB. Ação para você.',
                difficulty: 'easy'
            },
            {
                position: 'utg',
                action: 'rfi',
                stack: '40bb',
                description: 'Você está em UTG com 40BB. Ação para você.',
                difficulty: 'medium'
            }
        ];

        const advancedScenarios = [
            ...basicScenarios,
            {
                position: 'bb',
                action: 'vs_open_raise',
                stack: '40bb',
                description: 'Button abriu para 2.5BB, você está no Big Blind com 40BB.',
                difficulty: 'medium',
                context: 'bb_vs_btn'
            },
            {
                position: 'sb',
                action: 'vs_open_raise',
                stack: '40bb',
                description: 'Button abriu para 2.5BB, você está no Small Blind com 40BB.',
                difficulty: 'medium',
                context: 'sb_vs_btn'
            },
            {
                position: 'btn',
                action: 'vs_3bet',
                stack: '40bb',
                description: 'Você abriu no Button, Big Blind fez 3-bet para 8BB.',
                difficulty: 'hard',
                context: 'btn_vs_bb_3bet'
            },
            {
                position: 'utg',
                action: 'shove',
                stack: '15bb',
                description: 'Você está em UTG com 15BB. Ação para você.',
                difficulty: 'medium'
            }
        ];

        const scenarios = this.hasFeatureAccess(userTier, 'advancedTraining') 
            ? advancedScenarios 
            : basicScenarios;

        return scenarios.filter(scenario => 
            difficulty === 'all' || scenario.difficulty === difficulty
        );
    }

    // Validar resposta de treino
    validateTrainingAnswer(scenario, selectedHand, selectedAction, userTier) {
        try {
            const range = this.getGTORange(
                userTier, 
                scenario.stack, 
                scenario.position, 
                scenario.action, 
                scenario.context
            );

            if (!range) {
                return {
                    correct: false,
                    message: 'Range não encontrado para este cenário',
                    correctAction: null
                };
            }

            const correctAction = range[selectedHand];
            const isCorrect = correctAction === selectedAction;

            return {
                correct: isCorrect,
                correctAction: correctAction || 'fold',
                selectedAction: selectedAction,
                message: isCorrect 
                    ? 'Correto! Boa jogada.' 
                    : `Incorreto. A ação correta seria: ${correctAction || 'fold'}`,
                explanation: this.getActionExplanation(selectedHand, correctAction, scenario)
            };

        } catch (error) {
            return {
                correct: false,
                message: error.message,
                correctAction: null
            };
        }
    }

    // Obter explicação da ação
    getActionExplanation(hand, action, scenario) {
        const explanations = {
            'raise': `${hand} é uma mão forte o suficiente para abrir em ${scenario.position} com ${scenario.stack}.`,
            'call': `${hand} tem equity suficiente para call, mas não para 3-bet nesta situação.`,
            '3b': `${hand} é uma mão premium que deve ser jogada agressivamente com 3-bet.`,
            'fold': `${hand} não tem equity suficiente para continuar nesta situação.`,
            'shove': `Com ${scenario.stack}, ${hand} tem equity suficiente para shove.`,
            '4b': `${hand} é forte o suficiente para 4-bet contra o 3-bet do oponente.`
        };

        return explanations[action] || 'Ação baseada em cálculos GTO.';
    }

    // Obter tier do usuário (placeholder - seria integrado com sistema de pagamento)
    getUserTier(userId) {
        // Em produção, isso viria do banco de dados
        return 'free'; // Padrão para usuários gratuitos
    }

    // Obter informações de assinatura
    getSubscriptionInfo(userTier) {
        return this.subscriptionTiers[userTier] || this.subscriptionTiers.free;
    }
}

module.exports = PremiumContentService;
