/**
 * Modelo Range - Ranges de Poker dos Usuários
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Range = sequelize.define('Range', {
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
    stack: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: {
        isIn: [['10bb', '15bb', '20bb', '25bb', '30bb', '40bb', '50bb', '60bb', '80bb', '100bb']]
      }
    },
    position: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: {
        isIn: [['utg', 'utg1', 'mp', 'mp1', 'hj', 'co', 'btn', 'sb', 'bb']]
      }
    },
    actionContext: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: {
        isIn: [['rfi', 'vs_open_raise', 'vs_3bet', 'vs_all_in', 'shove']]
      }
    },
    rangeData: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      validate: {
        isValidRangeData(value) {
          if (typeof value !== 'object' || value === null) {
            throw new Error('Range data deve ser um objeto JSON válido');
          }
          
          // Validar que as chaves são mãos válidas de poker
          const validHands = this.getValidHands();
          const validActions = ['fold', 'call', 'raise', '3b', '4b', 'shove'];
          
          for (const [hand, action] of Object.entries(value)) {
            if (!validHands.includes(hand)) {
              throw new Error(`Mão inválida: ${hand}`);
            }
            if (!validActions.includes(action)) {
              throw new Error(`Ação inválida: ${action}`);
            }
          }
        }
      }
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: 'Nome personalizado para o range'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Descrição ou notas sobre o range'
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Se o range pode ser visualizado por outros usuários'
    }
  }, {
    tableName: 'ranges',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['userId', 'stack', 'position', 'actionContext'],
        name: 'unique_user_range_combination'
      },
      {
        fields: ['userId']
      },
      {
        fields: ['stack', 'position', 'actionContext']
      },
      {
        fields: ['isPublic']
      }
    ]
  });

  // Métodos estáticos
  Range.getValidHands = function() {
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
  };

  Range.findByFilters = function(userId, filters) {
    return this.findOne({
      where: {
        userId,
        stack: filters.stack,
        position: filters.position,
        actionContext: filters.actionContext
      }
    });
  };

  Range.findAllByUser = function(userId) {
    return this.findAll({
      where: { userId },
      order: [['updatedAt', 'DESC']]
    });
  };

  // Métodos de instância
  Range.prototype.getHandCount = function() {
    return Object.keys(this.rangeData).length;
  };

  Range.prototype.getActionBreakdown = function() {
    const breakdown = {
      fold: 0, call: 0, raise: 0, '3b': 0, '4b': 0, shove: 0
    };
    
    Object.values(this.rangeData).forEach(action => {
      if (breakdown.hasOwnProperty(action)) {
        breakdown[action]++;
      }
    });
    
    return breakdown;
  };

  // Associações
  Range.associate = function(models) {
    Range.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    });
  };

  return Range;
};
