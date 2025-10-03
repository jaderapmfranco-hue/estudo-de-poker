/**
 * Bankroll Management Service - Serviço Avançado de Gestão de Banca
 * Análises, recomendações e estratégias de bankroll management
 */

class BankrollManagementService {
    constructor() {
        this.stakesHierarchy = this.initializeStakesHierarchy();
        this.riskLevels = this.initializeRiskLevels();
        this.gameTypes = this.initializeGameTypes();
    }

    initializeStakesHierarchy() {
        return {
            'NL2': { value: 0.02, buyIn: 2, nextUp: 'NL5', nextDown: null },
            'NL5': { value: 0.05, buyIn: 5, nextUp: 'NL10', nextDown: 'NL2' },
            'NL10': { value: 0.10, buyIn: 10, nextUp: 'NL25', nextDown: 'NL5' },
            'NL25': { value: 0.25, buyIn: 25, nextUp: 'NL50', nextDown: 'NL10' },
            'NL50': { value: 0.50, buyIn: 50, nextUp: 'NL100', nextDown: 'NL25' },
            'NL100': { value: 1.00, buyIn: 100, nextUp: 'NL200', nextDown: 'NL50' },
            'NL200': { value: 2.00, buyIn: 200, nextUp: 'NL500', nextDown: 'NL100' },
            'NL500': { value: 5.00, buyIn: 500, nextUp: 'NL1000', nextDown: 'NL200' },
            'NL1000': { value: 10.00, buyIn: 1000, nextUp: null, nextDown: 'NL500' }
        };
    }

    initializeRiskLevels() {
        return {
            conservative: {
                name: 'Conservador',
                buyInMultiplier: 100,
                moveUpThreshold: 30,
                moveDownThreshold: 20,
                stopLossPercentage: 5,
                description: 'Gestão conservadora com baixo risco de ruína'
            },
            moderate: {
                name: 'Moderado',
                buyInMultiplier: 50,
                moveUpThreshold: 25,
                moveDownThreshold: 15,
                stopLossPercentage: 10,
                description: 'Equilíbrio entre crescimento e segurança'
            },
            aggressive: {
                name: 'Agressivo',
                buyInMultiplier: 25,
                moveUpThreshold: 20,
                moveDownThreshold: 10,
                stopLossPercentage: 15,
                description: 'Crescimento rápido com maior risco'
            },
            professional: {
                name: 'Profissional',
                buyInMultiplier: 40,
                moveUpThreshold: 25,
                moveDownThreshold: 15,
                stopLossPercentage: 8,
                description: 'Gestão profissional baseada em volume e winrate'
            }
        };
    }

    initializeGameTypes() {
        return {
            'cash': {
                name: 'Cash Game',
                varianceMultiplier: 1.0,
                sessionLengthFactor: 1.0,
                description: 'Jogos de dinheiro com blinds fixos'
            },
            'tournament': {
                name: 'Torneio',
                varianceMultiplier: 3.0,
                sessionLengthFactor: 2.5,
                description: 'Torneios com estrutura de eliminação'
            },
            'sng': {
                name: 'Sit & Go',
                varianceMultiplier: 2.0,
                sessionLengthFactor: 1.5,
                description: 'Torneios de mesa única'
            },
            'spin': {
                name: 'Spin & Go',
                varianceMultiplier: 4.0,
                sessionLengthFactor: 0.5,
                description: 'Torneios turbo de 3 jogadores'
            }
        };
    }

    // Calcular recomendações de bankroll
    calculateBankrollRecommendations(settings, sessions = []) {
        const {
            currentBankroll,
            currentStakes,
            riskLevel = 'moderate',
            gameType = 'cash'
        } = settings;

        const risk = this.riskLevels[riskLevel];
        const game = this.gameTypes[gameType];
        const stakes = this.stakesHierarchy[currentStakes];

        if (!stakes) {
            throw new Error('Stakes não reconhecidos');
        }

        // Calcular buy-in recomendado
        const baseBuyIn = stakes.buyIn;
        const adjustedMultiplier = risk.buyInMultiplier * game.varianceMultiplier;
        const recommendedBankroll = baseBuyIn * adjustedMultiplier;

        // Verificar se pode jogar o stake atual
        const canPlayCurrent = currentBankroll >= recommendedBankroll;

        // Calcular próximos stakes
        const nextStakeUp = stakes.nextUp ? this.stakesHierarchy[stakes.nextUp] : null;
        const nextStakeDown = stakes.nextDown ? this.stakesHierarchy[stakes.nextDown] : null;

        const canMoveUp = nextStakeUp ? 
            currentBankroll >= (nextStakeUp.buyIn * adjustedMultiplier * (risk.moveUpThreshold / 20)) : false;

        const shouldMoveDown = nextStakeDown ? 
            currentBankroll < (baseBuyIn * adjustedMultiplier * (risk.moveDownThreshold / 20)) : false;

        // Calcular estatísticas das sessões
        const sessionStats = this.calculateSessionStatistics(sessions, gameType);

        return {
            currentStatus: {
                canPlay: canPlayCurrent,
                recommendedBankroll,
                currentBankroll,
                buyInsAvailable: Math.floor(currentBankroll / baseBuyIn),
                riskOfRuin: this.calculateRiskOfRuin(currentBankroll, baseBuyIn, sessionStats.winRate)
            },
            recommendations: {
                canMoveUp,
                shouldMoveDown,
                nextStakeUp: nextStakeUp?.value || null,
                nextStakeDown: nextStakeDown?.value || null,
                optimalBuyIn: this.calculateOptimalBuyIn(currentBankroll, baseBuyIn, sessionStats),
                stopLossLimit: currentBankroll * (risk.stopLossPercentage / 100)
            },
            analysis: {
                riskLevel: risk.name,
                gameType: game.name,
                sessionStats,
                bankrollHealth: this.assessBankrollHealth(currentBankroll, recommendedBankroll, sessionStats)
            }
        };
    }

    // Calcular estatísticas das sessões
    calculateSessionStatistics(sessions, gameType = 'cash') {
        if (!sessions || sessions.length === 0) {
            return {
                totalSessions: 0,
                totalProfit: 0,
                winRate: 0,
                avgSession: 0,
                hourlyRate: 0,
                variance: 0,
                standardDeviation: 0,
                winningDays: 0,
                losingDays: 0,
                breakEvenDays: 0
            };
        }

        const totalSessions = sessions.length;
        const totalProfit = sessions.reduce((sum, session) => sum + parseFloat(session.profit || 0), 0);
        const winningSessions = sessions.filter(session => parseFloat(session.profit || 0) > 0).length;
        const winRate = (winningSessions / totalSessions) * 100;
        const avgSession = totalProfit / totalSessions;

        // Calcular hourly rate
        const totalHours = sessions.reduce((sum, session) => {
            const duration = session.duration || 0;
            return sum + (duration / 60); // Converter minutos para horas
        }, 0);
        const hourlyRate = totalHours > 0 ? totalProfit / totalHours : 0;

        // Calcular variância e desvio padrão
        const profits = sessions.map(session => parseFloat(session.profit || 0));
        const variance = this.calculateVariance(profits);
        const standardDeviation = Math.sqrt(variance);

        // Agrupar por dias
        const dayGroups = this.groupSessionsByDay(sessions);
        const dailyProfits = Object.values(dayGroups).map(daySessions => 
            daySessions.reduce((sum, session) => sum + parseFloat(session.profit || 0), 0)
        );

        const winningDays = dailyProfits.filter(profit => profit > 0).length;
        const losingDays = dailyProfits.filter(profit => profit < 0).length;
        const breakEvenDays = dailyProfits.filter(profit => profit === 0).length;

        return {
            totalSessions,
            totalProfit,
            winRate,
            avgSession,
            hourlyRate,
            variance,
            standardDeviation,
            winningDays,
            losingDays,
            breakEvenDays,
            dailyProfits,
            recentForm: this.calculateRecentForm(sessions.slice(-10)) // Últimas 10 sessões
        };
    }

    // Calcular variância
    calculateVariance(values) {
        if (values.length === 0) return 0;
        
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        const squaredDifferences = values.map(value => Math.pow(value - mean, 2));
        return squaredDifferences.reduce((sum, value) => sum + value, 0) / values.length;
    }

    // Agrupar sessões por dia
    groupSessionsByDay(sessions) {
        return sessions.reduce((groups, session) => {
            const date = new Date(session.sessionDate || session.createdAt).toDateString();
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(session);
            return groups;
        }, {});
    }

    // Calcular forma recente
    calculateRecentForm(recentSessions) {
        if (recentSessions.length === 0) return { trend: 'neutral', score: 0 };

        const profits = recentSessions.map(session => parseFloat(session.profit || 0));
        const totalProfit = profits.reduce((sum, profit) => sum + profit, 0);
        const winRate = (profits.filter(profit => profit > 0).length / profits.length) * 100;

        let trend = 'neutral';
        if (totalProfit > 0 && winRate > 60) trend = 'positive';
        else if (totalProfit < 0 && winRate < 40) trend = 'negative';

        return {
            trend,
            score: totalProfit,
            winRate,
            sessions: recentSessions.length
        };
    }

    // Calcular risco de ruína
    calculateRiskOfRuin(bankroll, buyIn, winRate) {
        if (winRate <= 0) return 100;
        
        const buyIns = bankroll / buyIn;
        const winRateDecimal = winRate / 100;
        
        // Fórmula simplificada de risco de ruína
        if (winRateDecimal >= 0.5) {
            const q = 1 - winRateDecimal;
            const p = winRateDecimal;
            return Math.pow(q / p, buyIns) * 100;
        } else {
            return 100; // Se winrate < 50%, risco é muito alto
        }
    }

    // Calcular buy-in ótimo
    calculateOptimalBuyIn(bankroll, standardBuyIn, sessionStats) {
        const { winRate, variance } = sessionStats;
        
        // Kelly Criterion adaptado
        if (winRate > 0 && variance > 0) {
            const edge = winRate / 100;
            const kellyFraction = edge / (variance / (standardBuyIn * standardBuyIn));
            const optimalFraction = Math.min(kellyFraction, 0.25); // Máximo 25% da banca
            return Math.min(bankroll * optimalFraction, standardBuyIn * 3); // Máximo 3 buy-ins
        }
        
        return standardBuyIn;
    }

    // Avaliar saúde da banca
    assessBankrollHealth(currentBankroll, recommendedBankroll, sessionStats) {
        const ratio = currentBankroll / recommendedBankroll;
        const { winRate, recentForm } = sessionStats;

        let health = 'poor';
        let score = 0;

        // Avaliar baseado na proporção da banca recomendada
        if (ratio >= 1.5) {
            health = 'excellent';
            score += 40;
        } else if (ratio >= 1.0) {
            health = 'good';
            score += 30;
        } else if (ratio >= 0.7) {
            health = 'fair';
            score += 20;
        } else {
            health = 'poor';
            score += 10;
        }

        // Avaliar baseado no winrate
        if (winRate >= 60) {
            score += 30;
        } else if (winRate >= 50) {
            score += 20;
        } else if (winRate >= 40) {
            score += 10;
        }

        // Avaliar forma recente
        if (recentForm.trend === 'positive') {
            score += 20;
        } else if (recentForm.trend === 'neutral') {
            score += 10;
        }

        // Ajustar health baseado no score total
        if (score >= 80) health = 'excellent';
        else if (score >= 60) health = 'good';
        else if (score >= 40) health = 'fair';
        else health = 'poor';

        return {
            status: health,
            score,
            ratio,
            recommendations: this.getHealthRecommendations(health, ratio, sessionStats)
        };
    }

    // Obter recomendações baseadas na saúde da banca
    getHealthRecommendations(health, ratio, sessionStats) {
        const recommendations = [];

        switch (health) {
            case 'excellent':
                recommendations.push('Sua banca está em excelente estado!');
                if (ratio > 2) {
                    recommendations.push('Considere subir de stake para maximizar o crescimento.');
                }
                break;

            case 'good':
                recommendations.push('Sua banca está saudável.');
                recommendations.push('Continue jogando de forma consistente.');
                break;

            case 'fair':
                recommendations.push('Sua banca precisa de atenção.');
                recommendations.push('Considere jogar de forma mais conservadora.');
                if (sessionStats.winRate < 50) {
                    recommendations.push('Foque em melhorar seu jogo antes de aumentar o volume.');
                }
                break;

            case 'poor':
                recommendations.push('ATENÇÃO: Sua banca está em risco!');
                recommendations.push('Considere descer de stake imediatamente.');
                recommendations.push('Revise sua estratégia e gestão de banca.');
                if (sessionStats.recentForm.trend === 'negative') {
                    recommendations.push('Considere fazer uma pausa para estudar.');
                }
                break;
        }

        return recommendations;
    }

    // Gerar relatório de performance
    generatePerformanceReport(sessions, settings) {
        const sessionStats = this.calculateSessionStatistics(sessions, settings.gameType);
        const recommendations = this.calculateBankrollRecommendations(settings, sessions);

        // Análise de tendências
        const monthlyData = this.analyzeMonthlyTrends(sessions);
        const weeklyData = this.analyzeWeeklyTrends(sessions);

        // Análise de stakes
        const stakesAnalysis = this.analyzeStakesPerformance(sessions);

        // Metas e objetivos
        const goals = this.calculateGoals(sessionStats, settings);

        return {
            summary: {
                totalProfit: sessionStats.totalProfit,
                totalSessions: sessionStats.totalSessions,
                winRate: sessionStats.winRate,
                hourlyRate: sessionStats.hourlyRate,
                bankrollHealth: recommendations.analysis.bankrollHealth
            },
            trends: {
                monthly: monthlyData,
                weekly: weeklyData,
                recentForm: sessionStats.recentForm
            },
            stakes: stakesAnalysis,
            goals: goals,
            recommendations: recommendations.analysis.bankrollHealth.recommendations
        };
    }

    // Analisar tendências mensais
    analyzeMonthlyTrends(sessions) {
        const monthlyGroups = sessions.reduce((groups, session) => {
            const date = new Date(session.sessionDate || session.createdAt);
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            
            if (!groups[monthKey]) {
                groups[monthKey] = [];
            }
            groups[monthKey].push(session);
            return groups;
        }, {});

        return Object.entries(monthlyGroups).map(([month, monthSessions]) => {
            const profit = monthSessions.reduce((sum, session) => sum + parseFloat(session.profit || 0), 0);
            const sessions_count = monthSessions.length;
            const winRate = (monthSessions.filter(session => parseFloat(session.profit || 0) > 0).length / sessions_count) * 100;

            return {
                month,
                profit,
                sessions: sessions_count,
                winRate,
                avgSession: profit / sessions_count
            };
        }).sort((a, b) => a.month.localeCompare(b.month));
    }

    // Analisar tendências semanais
    analyzeWeeklyTrends(sessions) {
        const last4Weeks = [];
        const now = new Date();
        
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date(now);
            weekStart.setDate(now.getDate() - (i * 7) - now.getDay());
            weekStart.setHours(0, 0, 0, 0);
            
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);
            weekEnd.setHours(23, 59, 59, 999);
            
            const weekSessions = sessions.filter(session => {
                const sessionDate = new Date(session.sessionDate || session.createdAt);
                return sessionDate >= weekStart && sessionDate <= weekEnd;
            });
            
            const profit = weekSessions.reduce((sum, session) => sum + parseFloat(session.profit || 0), 0);
            const winRate = weekSessions.length > 0 ? 
                (weekSessions.filter(session => parseFloat(session.profit || 0) > 0).length / weekSessions.length) * 100 : 0;
            
            last4Weeks.push({
                week: `Semana ${4 - i}`,
                startDate: weekStart.toISOString().split('T')[0],
                profit,
                sessions: weekSessions.length,
                winRate
            });
        }
        
        return last4Weeks;
    }

    // Analisar performance por stakes
    analyzeStakesPerformance(sessions) {
        const stakesGroups = sessions.reduce((groups, session) => {
            const stakes = session.stakes || 'Unknown';
            if (!groups[stakes]) {
                groups[stakes] = [];
            }
            groups[stakes].push(session);
            return groups;
        }, {});

        return Object.entries(stakesGroups).map(([stakes, stakesSessions]) => {
            const profit = stakesSessions.reduce((sum, session) => sum + parseFloat(session.profit || 0), 0);
            const sessions_count = stakesSessions.length;
            const winRate = (stakesSessions.filter(session => parseFloat(session.profit || 0) > 0).length / sessions_count) * 100;
            const avgSession = profit / sessions_count;

            return {
                stakes,
                profit,
                sessions: sessions_count,
                winRate,
                avgSession,
                roi: this.stakesHierarchy[stakes] ? (profit / (this.stakesHierarchy[stakes].buyIn * sessions_count)) * 100 : 0
            };
        }).sort((a, b) => {
            const aValue = this.stakesHierarchy[a.stakes]?.value || 0;
            const bValue = this.stakesHierarchy[b.stakes]?.value || 0;
            return aValue - bValue;
        });
    }

    // Calcular metas e objetivos
    calculateGoals(sessionStats, settings) {
        const { currentBankroll } = settings;
        const { hourlyRate, totalProfit } = sessionStats;

        // Metas baseadas no desempenho atual
        const monthlyGoal = hourlyRate * 100; // 100 horas por mês
        const yearlyGoal = monthlyGoal * 12;
        
        // Meta de crescimento da banca
        const bankrollGrowthGoal = currentBankroll * 0.5; // 50% de crescimento anual
        
        // Metas de volume
        const sessionsPerWeek = Math.max(sessionStats.totalSessions / 4, 10); // Pelo menos 10 sessões por semana
        
        return {
            monthly: {
                profit: monthlyGoal,
                sessions: sessionsPerWeek * 4,
                hours: 100
            },
            yearly: {
                profit: yearlyGoal,
                bankrollGrowth: bankrollGrowthGoal,
                sessions: sessionsPerWeek * 52
            },
            current: {
                monthlyProgress: (totalProfit / monthlyGoal) * 100,
                bankrollProgress: (totalProfit / bankrollGrowthGoal) * 100
            }
        };
    }

    // Simular cenários de bankroll
    simulateBankrollScenarios(settings, sessions) {
        const sessionStats = this.calculateSessionStatistics(sessions);
        const { currentBankroll } = settings;
        
        const scenarios = {
            conservative: this.simulateScenario(currentBankroll, sessionStats, 0.8, 100),
            realistic: this.simulateScenario(currentBankroll, sessionStats, 1.0, 100),
            optimistic: this.simulateScenario(currentBankroll, sessionStats, 1.2, 100)
        };
        
        return scenarios;
    }

    // Simular cenário específico
    simulateScenario(initialBankroll, sessionStats, multiplier, sessions) {
        let bankroll = initialBankroll;
        const { avgSession, standardDeviation } = sessionStats;
        const adjustedAvg = avgSession * multiplier;
        
        const results = [];
        
        for (let i = 0; i < sessions; i++) {
            // Simular resultado da sessão com distribuição normal
            const randomFactor = this.generateNormalRandom();
            const sessionResult = adjustedAvg + (standardDeviation * randomFactor);
            
            bankroll += sessionResult;
            results.push({
                session: i + 1,
                bankroll: Math.max(0, bankroll),
                profit: sessionResult
            });
            
            // Se a banca zerar, parar simulação
            if (bankroll <= 0) break;
        }
        
        return {
            finalBankroll: bankroll,
            maxBankroll: Math.max(...results.map(r => r.bankroll)),
            minBankroll: Math.min(...results.map(r => r.bankroll)),
            results: results.slice(-20) // Últimas 20 sessões
        };
    }

    // Gerar número aleatório com distribuição normal
    generateNormalRandom() {
        // Box-Muller transform
        const u1 = Math.random();
        const u2 = Math.random();
        return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }

    // Obter alertas e notificações
    getBankrollAlerts(settings, sessions) {
        const alerts = [];
        const recommendations = this.calculateBankrollRecommendations(settings, sessions);
        const sessionStats = this.calculateSessionStatistics(sessions);
        
        // Alertas de risco
        if (recommendations.currentStatus.riskOfRuin > 10) {
            alerts.push({
                type: 'danger',
                title: 'Alto Risco de Ruína',
                message: `Seu risco de ruína é de ${recommendations.currentStatus.riskOfRuin.toFixed(1)}%`,
                action: 'Considere descer de stake ou aumentar a banca'
            });
        }
        
        // Alertas de movimento de stakes
        if (recommendations.recommendations.shouldMoveDown) {
            alerts.push({
                type: 'warning',
                title: 'Recomendação: Descer de Stake',
                message: 'Sua banca não suporta mais o stake atual',
                action: `Considere jogar ${recommendations.recommendations.nextStakeDown}`
            });
        }
        
        if (recommendations.recommendations.canMoveUp) {
            alerts.push({
                type: 'success',
                title: 'Oportunidade: Subir de Stake',
                message: 'Sua banca permite jogar em stakes maiores',
                action: `Você pode subir para ${recommendations.recommendations.nextStakeUp}`
            });
        }
        
        // Alertas de performance
        if (sessionStats.recentForm.trend === 'negative') {
            alerts.push({
                type: 'warning',
                title: 'Forma Recente Negativa',
                message: 'Suas últimas sessões têm sido negativas',
                action: 'Considere revisar sua estratégia ou fazer uma pausa'
            });
        }
        
        // Alertas de volume
        const recentSessions = sessions.filter(session => {
            const sessionDate = new Date(session.sessionDate || session.createdAt);
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            return sessionDate >= weekAgo;
        });
        
        if (recentSessions.length < 5) {
            alerts.push({
                type: 'info',
                title: 'Baixo Volume',
                message: 'Você jogou poucas sessões esta semana',
                action: 'Considere aumentar o volume para melhores resultados'
            });
        }
        
        return alerts;
    }
}

module.exports = BankrollManagementService;
