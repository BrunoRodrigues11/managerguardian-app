import React, { useState } from 'react';
import { Wrench, Mail, Lock, AlertCircle, Loader2, ArrowLeft, ShieldCheck, KeyRound } from 'lucide-react';
import { ApiService } from '../services/api'; // Atualizado para o ApiService real
import { User } from '../types';
import { toast } from 'sonner';

interface LoginProps {
  onLogin: (user: User) => void;
}

type AuthMode = 'login' | 'forgot-password' | 'verify-code' | 'reset-password';

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const user = await ApiService.login(email, password);
      
      // Opcional: Se a API já bloqueia usuários inativos e retorna erro, 
      // este if pode ser redundante, mas é uma boa dupla checagem no front.
      if (!user.active) {
        setError('Seu acesso está inativo. Contate um supervisor.');
        setIsLoading(false);
        return;
      }
      
      onLogin(user);
    } catch (err: any) {
      console.error('Erro no login:', err);
      // Captura a mensagem de erro vinda da API (ex: "Senha incorreta") ou exibe um erro genérico
      setError(err.response?.data?.error || 'Erro de conexão ou credenciais inválidas.');
      setIsLoading(false);
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await ApiService.forgotPassword(email);
      // Mantemos a mensagem de sucesso padrão por segurança (Anti-Enumeration)
      toast.info("Se o e-mail existir, um código foi enviado!");
      setMode('verify-code');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Erro ao processar a solicitação.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = verificationCode.join('');
    if (code.length === 6) {
      // Como a validação final do código acontece na etapa de reset no backend,
      // aqui nós apenas avançamos a interface para o usuário digitar a nova senha.
      setMode('reset-password');
    } else {
      setError('Por favor, insira o código completo de 6 dígitos.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      return setError('As senhas não coincidem.');
    }
    if (newPassword.length < 4) {
      return setError('A senha deve ter pelo menos 4 caracteres.');
    }

    setIsLoading(true);
    try {
      const code = verificationCode.join('');
      await ApiService.resetPassword(email, code, newPassword);
      
      toast.success("Senha redefinida com sucesso!");
      setMode('login');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setVerificationCode(['', '', '', '', '', '']);
    } catch (err: any) {
      // Captura erros como "Código expirado" ou "Código inválido"
      setError(err.response?.data?.error || 'Erro ao redefinir a senha. Tente novamente.');
      
      // Se o código for inválido, podemos voltar para a tela de digitar o código
      if (err.response?.data?.error?.includes('Código')) {
          setMode('verify-code');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    const newCode = [...verificationCode];
    newCode[index] = value;
    setVerificationCode(newCode);

    // Auto focus next input
    if (value !== '' && index < 5) {
      const nextInput = document.getElementById(`code-${index + 1}`);
      nextInput?.focus();
    }
  };

  const renderBackToLogin = () => (
    <button 
      type="button" 
      onClick={() => {
        setMode('login');
        setError('');
      }} 
      className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-blue-600 transition-colors mb-6"
    >
      <ArrowLeft size={16} /> Voltar para o Login
    </button>
  );

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 transition-colors duration-500">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center bg-blue-600 p-3 rounded-2xl shadow-lg shadow-blue-500/20 mb-4 ring-4 ring-blue-500/10">
            <Wrench className="text-white h-8 w-8" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">Gestão TI Pro</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2 font-medium">Controle operacional, financeiro e de acessos</p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="p-10">
            
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-6">
                {error && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl flex items-center gap-3 text-red-700 dark:text-red-300 animate-shake">
                    <AlertCircle className="h-5 w-5 flex-shrink-0" />
                    <span className="text-sm font-semibold">{error}</span>
                  </div>
                )}

                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-bold text-gray-800 dark:text-gray-200 mb-2 ml-1">E-mail Corporativo</label>
                    <div className="relative group">
                      <Mail className="absolute left-4 top-3.5 h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                      <input
                        type="email"
                        required
                        placeholder="admin@ti.com"
                        value={email || ''}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-500 font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2 ml-1">
                      <label className="text-sm font-bold text-gray-800 dark:text-gray-200">Senha</label>
                      <button 
                        type="button" 
                        onClick={() => { setMode('forgot-password'); setError(''); }} 
                        className="text-xs font-black uppercase tracking-widest text-blue-600 dark:text-blue-400 hover:text-blue-700"
                      >
                        Esqueci a senha
                      </button>
                    </div>
                    <div className="relative group">
                      <Lock className="absolute left-4 top-3.5 h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                      <input
                        type="password"
                        required
                        placeholder="••••••••"
                        value={password || ''}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder-gray-400 dark:placeholder-gray-500 font-bold"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-500/25 transition-all active:scale-[0.97] flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Autenticando...
                    </>
                  ) : (
                    'Acessar Painel'
                  )}
                </button>
              </form>
            )}

            {mode === 'forgot-password' && (
              <div>
                {renderBackToLogin()}
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Recuperar Senha</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">Insira seu e-mail para receber um código de verificação.</p>
                
                <form onSubmit={handleSendCode} className="space-y-6">
                  {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl flex items-center gap-3 text-red-700 dark:text-red-300">
                      <AlertCircle className="h-5 w-5" />
                      <span className="text-sm font-semibold">{error}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">E-mail Cadastrado</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" />
                      <input
                        type="email"
                        required
                        placeholder="seu@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all font-bold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 bg-gray-900 dark:bg-white dark:text-gray-900 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.97] flex items-center justify-center gap-2"
                  >
                    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Enviar Código'}
                  </button>
                </form>
              </div>
            )}

            {mode === 'verify-code' && (
              <div>
                {renderBackToLogin()}
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Verificar Código</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">Enviamos um código de 6 dígitos para <span className="font-bold text-gray-900 dark:text-white">{email}</span></p>

                <form onSubmit={handleVerifyCode} className="space-y-8">
                   {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl flex items-center gap-3 text-red-700 dark:text-red-300">
                      <AlertCircle className="h-5 w-5" />
                      <span className="text-sm font-semibold">{error}</span>
                    </div>
                  )}

                  <div className="flex justify-between gap-2">
                    {verificationCode.map((digit, index) => (
                      <input
                        key={index}
                        id={`code-${index}`}
                        type="text"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleCodeChange(index, e.target.value)}
                        className="w-12 h-14 text-center text-xl font-black bg-gray-50 dark:bg-gray-800/50 border-2 border-gray-200 dark:border-gray-700 rounded-xl focus:border-blue-500 focus:ring-0 outline-none text-gray-900 dark:text-white transition-all shadow-sm"
                      />
                    ))}
                  </div>

                  <div className="space-y-4">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.97] flex items-center justify-center gap-2"
                    >
                      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Confirmar Código'}
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setMode('forgot-password')} 
                      className="w-full text-xs font-bold text-gray-400 hover:text-gray-600 uppercase tracking-widest"
                    >
                      Não recebi o código
                    </button>
                  </div>
                </form>
              </div>
            )}

            {mode === 'reset-password' && (
              <div>
                <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Nova Senha</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">Defina sua nova credencial de acesso.</p>

                <form onSubmit={handleResetPassword} className="space-y-6">
                  {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl flex items-center gap-3 text-red-700 dark:text-red-300">
                      <AlertCircle className="h-5 w-5" />
                      <span className="text-sm font-semibold">{error}</span>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Nova Senha</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" />
                        <input
                          type="password"
                          required
                          placeholder="••••••••"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Confirmar Senha</label>
                      <div className="relative">
                        <ShieldCheck className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" />
                        <input
                          type="password"
                          required
                          placeholder="••••••••"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 bg-green-600 hover:bg-green-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.97] flex items-center justify-center gap-2"
                  >
                    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Redefinir e Entrar'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="px-8 py-5 bg-gray-50 dark:bg-gray-800/80 border-t border-gray-100 dark:border-gray-800 text-center">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Ambiente Seguro - Gestão TI Pro 1.5.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;