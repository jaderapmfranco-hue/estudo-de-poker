/**
 * Modelo BankrollSession - Sessões de Jogo
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const BankrollSession = sequelize.define('BankrollSession', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    stakes: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: {
        isIn: [['nl2', 'nl5', 'nl10', 'nl25', 'nl50', 'nl100', 'nl200', 'nl500', 'nl1000']]
      }
    },
    buyIn: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0,
        isDecimal: true
      }
    },
    cashOut: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0,
        isDecimal: true
      }
    },
    profit: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        isDecimal: true
      }
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0
      },
      comment: 'Duração da sessão em minutos'
    },
    handsPlayed: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0
      }
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Notas sobre a sessão'
    },
    sessionDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    tableType: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'cash',
      validate: {
        isIn: [['cash', 'tournament', 'sit_and_go', 'spin_and_go']]
      }
    },
    tableSize: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 6,
      validate: {
        isIn: [[2, 3, 4, 5, 6, 7, 8, 9]]
      }
    }
  }, {
    tableName: 'bankroll_sessions',
    timestamps: true,
    indexes: [
      {
        fields: ['userId']
      },
      {
        fields: ['sessionDate']
      },
      {
        fields: ['stakes']
      },
      {
        fields: ['profit']
      },
      {
        fields: ['userId', 'sessionDate']
      }
    ],
    hooks: {
      beforeCreate: (session) => {
        // Calcular profit automaticamente
        session.profit = parseFloat(session.cashOut) - parseFloat(session.buyIn);
      },
      beforeUpdate: (session) => {
        // Recalcular profit se buyIn ou cashOut mudaram
        if (session.changed('buyIn') || session.changed('cashOut')) {
          session.profit = parseFloat(session.cashOut) - parseFloat(session.buyIn);
        }
      }
    }
  });

  // Métodos de instância
  BankrollSession.prototype.isWinningSession = function() {
    return parseFloat(this.profit) > 0;
  };

  BankrollSession.prototype.getROI = function() {
    if (parseFloat(this.buyIn) === 0) return 0;
    return (parseFloat(this.profit) / parseFloat(this.buyIn)) * 100;
  };

  BankrollSession.prototype.getHourlyRate = function() {
    if (!this.duration || this.duration === 0) return 0;
    const hours = this.duration / 60;
    return parseFloat(this.profit) / hours;
  };

  // Métodos estáticos
  BankrollSession.findByUserId = function(userId, options = {}) {
    const whereClause = { userId };
    
    if (options.startDate && options.endDate) {
      whereClause.sessionDate = {
        [sequelize.Op.between]: [options.startDate, options.endDate]
      };
    }
    
    if (options.stakes) {
      whereClause.stakes = options.stakes;
    }
    
    return this.findAll({
      where: whereClause,
      order: [['sessionDate', 'DESC'], ['createdAt', 'DESC']],
      limit: options.limit || null,
      offset: options.offset || 0
    });
  };

  BankrollSession.getStatsByUserId = async function(userId, options = {}) {
    const whereClause = { userId };
    
    if (options.startDate && options.endDate) {
      whereClause.sessionDate = {
        [sequelize.Op.between]: [options.startDate, options.endDate]
      };
    }
    
    if (options.stakes) {
      whereClause.stakes = options.stakes;
    }
    
    const sessions = await this.findAll({
      where: whereClause,
      attributes: [
        'profit',
        'buyIn',
        'cashOut',
        'duration',
        'handsPlayed'
      ]
    });
    
    if (sessions.length === 0) {
      return {
        totalSessions: 0,
        totalProfit: 0,
        totalBuyIn: 0,
        totalCashOut: 0,
        winRate: 0,
        avgProfit: 0,
        avgDuration: 0,
        totalHands: 0,
        bestSession: 0,
        worstSession: 0
      };
    }
    
    const totalProfit = sessions.reduce((sum, s) => sum + parseFloat(s.profit), 0);
    const totalBuyIn = sessions.reduce((sum, s) => sum + parseFloat(s.buyIn), 0);
    const totalCashOut = sessions.reduce((sum, s) => sum + parseFloat(s.cashOut), 0);
    const winningSessions = sessions.filter(s => parseFloat(s.profit) > 0).length;
    const totalDuration = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const totalHands = sessions.reduce((sum, s) => sum + (s.handsPlayed || 0), 0);
    
    const profits = sessions.map(s => parseFloat(s.profit));
    const bestSession = Math.max(...profits);
    const worstSession = Math.min(...profits);
    
    return {
      totalSessions: sessions.length,
      totalProfit: totalProfit,
      totalBuyIn: totalBuyIn,
      totalCashOut: totalCashOut,
      winRate: (winningSessions / sessions.length) * 100,
      avgProfit: totalProfit / sessions.length,
      avgDuration: totalDuration / sessions.length,
      totalHands: totalHands,
      bestSession: bestSession,
      worstSession: worstSession
    };
  };

  BankrollSession.getTodaysSessions = function(userId) {
    const today = new Date().toISOString().split('T')[0];
    return this.findAll({
      where: {
        userId,
        sessionDate: today
      },
      order: [['createdAt', 'DESC']]
    });
  };

  BankrollSession.getTodaysProfit = async function(userId) {
    const todaysSessions = await this.getTodaysSessions(userId);
    return todaysSessions.reduce((sum, session) => sum + parseFloat(session.profit), 0);
  };

  // Associações
  BankrollSession.associate = function(models) {
    BankrollSession.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    });
  };

  return BankrollSession;
};
