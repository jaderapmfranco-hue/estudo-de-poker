/**
 * Modelo BankrollSettings - Configurações de Gestão de Banca
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const BankrollSettings = sequelize.define('BankrollSettings', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    initialBankroll: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0,
        isDecimal: true
      }
    },
    currentBankroll: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
        isDecimal: true
      }
    },
    dailyLossLimit: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0,
        isDecimal: true
      }
    },
    currentStakes: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: {
        isIn: [['nl2', 'nl5', 'nl10', 'nl25', 'nl50', 'nl100', 'nl200', 'nl500', 'nl1000']]
      }
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'BRL',
      validate: {
        isIn: [['BRL', 'USD', 'EUR', 'GBP']]
      }
    },
    buyInMultiplier: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 100,
      validate: {
        min: 20,
        max: 500
      },
      comment: 'Quantos big blinds para buy-in (padrão: 100bb)'
    },
    moveUpThreshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 25,
      validate: {
        min: 10,
        max: 100
      },
      comment: 'Quantos buy-ins para subir de stake'
    },
    moveDownThreshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 15,
      validate: {
        min: 5,
        max: 50
      },
      comment: 'Quantos buy-ins para descer de stake'
    },
    stopLossEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: 'Se o stop loss diário está ativo'
    },
    autoStakeManagement: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Se a gestão automática de stakes está ativa'
    }
  }, {
    tableName: 'bankroll_settings',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['userId']
      }
    ],
    hooks: {
      beforeCreate: (settings) => {
        if (!settings.currentBankroll) {
          settings.currentBankroll = settings.initialBankroll;
        }
      }
    }
  });

  // Métodos de instância
  BankrollSettings.prototype.getBuyInAmount = function() {
    const stakesMap = {
      'nl2': 0.02,
      'nl5': 0.05,
      'nl10': 0.10,
      'nl25': 0.25,
      'nl50': 0.50,
      'nl100': 1.00,
      'nl200': 2.00,
      'nl500': 5.00,
      'nl1000': 10.00
    };
    
    const bigBlind = stakesMap[this.currentStakes] || 0.10;
    return bigBlind * this.buyInMultiplier;
  };

  BankrollSettings.prototype.canPlayStakes = function() {
    const buyInAmount = this.getBuyInAmount();
    const requiredBankroll = buyInAmount * this.moveDownThreshold;
    return this.currentBankroll >= requiredBankroll;
  };

  BankrollSettings.prototype.shouldMoveUp = function() {
    const buyInAmount = this.getBuyInAmount();
    const requiredBankroll = buyInAmount * this.moveUpThreshold;
    return this.currentBankroll >= requiredBankroll;
  };

  BankrollSettings.prototype.shouldMoveDown = function() {
    const buyInAmount = this.getBuyInAmount();
    const requiredBankroll = buyInAmount * this.moveDownThreshold;
    return this.currentBankroll < requiredBankroll;
  };

  BankrollSettings.prototype.updateBankroll = function(amount) {
    this.currentBankroll = parseFloat(this.currentBankroll) + parseFloat(amount);
    return this.save();
  };

  BankrollSettings.prototype.getNextStakeUp = function() {
    const stakes = ['nl2', 'nl5', 'nl10', 'nl25', 'nl50', 'nl100', 'nl200', 'nl500', 'nl1000'];
    const currentIndex = stakes.indexOf(this.currentStakes);
    return currentIndex < stakes.length - 1 ? stakes[currentIndex + 1] : null;
  };

  BankrollSettings.prototype.getNextStakeDown = function() {
    const stakes = ['nl2', 'nl5', 'nl10', 'nl25', 'nl50', 'nl100', 'nl200', 'nl500', 'nl1000'];
    const currentIndex = stakes.indexOf(this.currentStakes);
    return currentIndex > 0 ? stakes[currentIndex - 1] : null;
  };

  // Métodos estáticos
  BankrollSettings.findByUserId = function(userId) {
    return this.findOne({
      where: { userId }
    });
  };

  // Associações
  BankrollSettings.associate = function(models) {
    BankrollSettings.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    });
  };

  return BankrollSettings;
};
