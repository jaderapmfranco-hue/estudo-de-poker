/**
 * Index dos Modelos - Inicialização do Sequelize
 */

const { Sequelize } = require('sequelize');
const config = require('../config/database');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

// Inicializar Sequelize
let sequelize;
if (dbConfig.dialect === 'sqlite') {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: dbConfig.storage,
    logging: dbConfig.logging,
    pool: dbConfig.pool
  });
} else {
  sequelize = new Sequelize(
    dbConfig.database,
    dbConfig.username,
    dbConfig.password,
    {
      host: dbConfig.host,
      port: dbConfig.port,
      dialect: dbConfig.dialect,
      logging: dbConfig.logging,
      pool: dbConfig.pool,
      dialectOptions: dbConfig.dialectOptions || {}
    }
  );
}

// Importar modelos
const User = require('./User')(sequelize);
const Range = require('./Range')(sequelize);
const BankrollSettings = require('./BankrollSettings')(sequelize);
const BankrollSession = require('./BankrollSession')(sequelize);

// Objeto com todos os modelos
const models = {
  User,
  Range,
  BankrollSettings,
  BankrollSession,
  sequelize,
  Sequelize
};

// Configurar associações
Object.keys(models).forEach(modelName => {
  if (models[modelName].associate) {
    models[modelName].associate(models);
  }
});

// Função para testar conexão
models.testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Conexão com o banco de dados estabelecida com sucesso.');
    return true;
  } catch (error) {
    console.error('❌ Erro ao conectar com o banco de dados:', error.message);
    return false;
  }
};

// Função para sincronizar modelos
models.syncDatabase = async (force = false) => {
  try {
    // Para SQLite, sempre permitir sincronização
    if (env === 'development' || dbConfig.dialect === 'sqlite') {
      await sequelize.sync({ force });
      console.log('✅ Modelos sincronizados com o banco de dados.');
    } else {
      console.log('⚠️  Sincronização automática desabilitada em produção. Use migrations.');
    }
  } catch (error) {
    console.error('❌ Erro ao sincronizar modelos:', error.message);
    throw error;
  }
};

// Função para fechar conexão
models.closeConnection = async () => {
  try {
    await sequelize.close();
    console.log('✅ Conexão com o banco de dados fechada.');
  } catch (error) {
    console.error('❌ Erro ao fechar conexão:', error.message);
  }
};

module.exports = models;
