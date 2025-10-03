/**
 * Server.js - Servidor Principal do Backend
 * A Bússola do Jogador - MVP com Banco de Dados
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config();

// Importar modelos do banco de dados
const { testConnection, syncDatabase, closeConnection } = require('./models');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares de Segurança
app.use(helmet());
app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? true : (process.env.FRONTEND_URL || 'http://localhost:3000'),
    credentials: true
}));

// Middlewares de Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Middleware de Logging
app.use(morgan('combined'));

// Servir arquivos estáticos do frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// Rotas da API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/ranges', require('./routes/ranges'));
app.use('/api/bankroll', require('./routes/bankroll'));

// Rota de health check
app.get('/api/health', async (req, res) => {
    try {
        const dbConnected = await testConnection();
        
        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            environment: process.env.NODE_ENV || 'development',
            database: dbConnected ? 'connected' : 'disconnected'
        });
    } catch (error) {
        res.status(500).json({
            status: 'ERROR',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            environment: process.env.NODE_ENV || 'development',
            database: 'error',
            error: error.message
        });
    }
});

// Middleware para rotas não encontradas da API
app.use((req, res, next) => {
    // Se for uma rota da API que não foi encontrada
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({
            error: {
                message: 'API endpoint não encontrado',
                status: 404,
                path: req.path,
                timestamp: new Date().toISOString()
            }
        });
    }
    
    // Servir o frontend para todas as outras rotas
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
    console.error('Erro não tratado:', err);
    
    res.status(err.status || 500).json({
        error: {
            message: err.message || 'Erro interno do servidor',
            status: err.status || 500,
            timestamp: new Date().toISOString()
        }
    });
});

// Função para inicializar o servidor
async function startServer() {
    try {
        console.log('🔄 Iniciando servidor...');
        
        // Testar conexão com o banco de dados
        console.log('🔄 Testando conexão com o banco de dados...');
        const dbConnected = await testConnection();
        
        if (!dbConnected) {
            console.log('⚠️  Servidor iniciará sem conexão com banco de dados');
            console.log('💡 Verifique as configurações do banco em .env');
        } else {
            // Sincronizar modelos do banco de dados
            console.log('🔄 Sincronizando modelos do banco de dados...');
            await syncDatabase(false); // false = não forçar recriação das tabelas
        }
        
        // Iniciar servidor
        const server = app.listen(PORT, '0.0.0.0', () => {
            console.log('🚀 Servidor rodando na porta', PORT);
            console.log('📱 Frontend:', `http://localhost:${PORT}`);
            console.log('🔧 API:', `http://localhost:${PORT}/api`);
            console.log('💚 Health Check:', `http://localhost:${PORT}/api/health`);
            console.log('🌍 Ambiente:', process.env.NODE_ENV || 'development');
            console.log('🗄️  Banco de dados:', dbConnected ? '✅ Conectado' : '❌ Desconectado');
        });
        
        // Graceful shutdown
        const gracefulShutdown = async (signal) => {
            console.log(`🛑 Recebido ${signal}, encerrando servidor...`);
            
            server.close(async () => {
                console.log('🔄 Fechando conexões...');
                
                try {
                    await closeConnection();
                    console.log('✅ Servidor encerrado com sucesso');
                    process.exit(0);
                } catch (error) {
                    console.error('❌ Erro ao encerrar servidor:', error);
                    process.exit(1);
                }
            });
        };
        
        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
        
        return server;
        
    } catch (error) {
        console.error('❌ Erro ao iniciar servidor:', error);
        process.exit(1);
    }
}

// Inicializar servidor apenas se este arquivo for executado diretamente
if (require.main === module) {
    startServer();
}

module.exports = { app, startServer };
