/**
 * Auth Routes - Rotas de Autenticação
 * Implementação completa com JWT e banco de dados
 */

const express = require('express');
const { User } = require('../models');
const { generateToken, authenticateToken } = require('../middleware/auth');
const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Validação básica
        if (!name || !email || !password) {
            return res.status(400).json({
                error: 'Todos os campos são obrigatórios'
            });
        }
        
        // Validação de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                error: 'Email inválido'
            });
        }
        
        // Validação de senha
        if (password.length < 6) {
            return res.status(400).json({
                error: 'A senha deve ter pelo menos 6 caracteres'
            });
        }
        
        // Verificar se o email já existe
        const existingUser = await User.findByEmail(email);
        if (existingUser) {
            return res.status(409).json({
                error: 'Email já está em uso'
            });
        }
        
        // Criar usuário
        const user = await User.create({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password
        });
        
        // Gerar token
        const token = generateToken(user.id);
        
        // Atualizar último login
        await user.update({ lastLoginAt: new Date() });
        
        res.status(201).json({
            message: 'Usuário criado com sucesso',
            user: user.toJSON(),
            token
        });
        
    } catch (error) {
        console.error('Erro no registro:', error);
        
        // Tratar erros de validação do Sequelize
        if (error.name === 'SequelizeValidationError') {
            const validationErrors = error.errors.map(err => err.message);
            return res.status(400).json({
                error: 'Dados inválidos',
                details: validationErrors
            });
        }
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({
                error: 'Email já está em uso'
            });
        }
        
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Validação básica
        if (!email || !password) {
            return res.status(400).json({
                error: 'Email e senha são obrigatórios'
            });
        }
        
        // Buscar usuário por email
        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(401).json({
                error: 'Credenciais inválidas'
            });
        }
        
        // Verificar se o usuário está ativo
        if (!user.isActive) {
            return res.status(401).json({
                error: 'Conta desativada. Entre em contato com o suporte.'
            });
        }
        
        // Verificar senha
        const isValidPassword = await user.validatePassword(password);
        if (!isValidPassword) {
            return res.status(401).json({
                error: 'Credenciais inválidas'
            });
        }
        
        // Gerar token
        const token = generateToken(user.id);
        
        // Atualizar último login
        await user.update({ lastLoginAt: new Date() });
        
        res.json({
            message: 'Login realizado com sucesso',
            user: user.toJSON(),
            token
        });
        
    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, async (req, res) => {
    try {
        // Em uma implementação mais robusta, poderíamos invalidar o token
        // adicionando-o a uma blacklist no Redis ou banco de dados
        
        res.json({
            message: 'Logout realizado com sucesso'
        });
        
    } catch (error) {
        console.error('Erro no logout:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
    try {
        // O usuário já está disponível em req.user através do middleware
        res.json({
            user: req.user.toJSON()
        });
        
    } catch (error) {
        console.error('Erro ao buscar informações do usuário:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// PUT /api/auth/profile
router.put('/profile', authenticateToken, async (req, res) => {
    try {
        const { name } = req.body;
        
        if (!name || name.trim().length < 2) {
            return res.status(400).json({
                error: 'Nome deve ter pelo menos 2 caracteres'
            });
        }
        
        await req.user.update({
            name: name.trim()
        });
        
        res.json({
            message: 'Perfil atualizado com sucesso',
            user: req.user.toJSON()
        });
        
    } catch (error) {
        console.error('Erro ao atualizar perfil:', error);
        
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

// PUT /api/auth/password
router.put('/password', authenticateToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                error: 'Senha atual e nova senha são obrigatórias'
            });
        }
        
        if (newPassword.length < 6) {
            return res.status(400).json({
                error: 'A nova senha deve ter pelo menos 6 caracteres'
            });
        }
        
        // Verificar senha atual
        const isValidPassword = await req.user.validatePassword(currentPassword);
        if (!isValidPassword) {
            return res.status(401).json({
                error: 'Senha atual incorreta'
            });
        }
        
        // Atualizar senha
        await req.user.update({
            password: newPassword
        });
        
        res.json({
            message: 'Senha atualizada com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao atualizar senha:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

// DELETE /api/auth/account
router.delete('/account', authenticateToken, async (req, res) => {
    try {
        const { password } = req.body;
        
        if (!password) {
            return res.status(400).json({
                error: 'Senha é obrigatória para excluir a conta'
            });
        }
        
        // Verificar senha
        const isValidPassword = await req.user.validatePassword(password);
        if (!isValidPassword) {
            return res.status(401).json({
                error: 'Senha incorreta'
            });
        }
        
        // Em vez de excluir, desativar a conta
        await req.user.update({
            isActive: false
        });
        
        res.json({
            message: 'Conta desativada com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao desativar conta:', error);
        res.status(500).json({
            error: 'Erro interno do servidor'
        });
    }
});

module.exports = router;
