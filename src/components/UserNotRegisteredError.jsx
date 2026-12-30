import React from 'react';
import { base44 } from '@/api/base44Client';
import { ShieldAlert, LogOut } from 'lucide-react';

const UserNotRegisteredError = () => {
  const handleLogout = () => {
    // Prevenir retorno via botão "Voltar"
    window.history.pushState(null, '', window.location.href);
    base44.auth.logout();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 px-4">
      <div className="max-w-md w-full p-8 bg-white rounded-2xl shadow-2xl border border-slate-200">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 mb-6 rounded-full bg-red-100">
            <ShieldAlert className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-3">Acesso Restrito</h1>
          <p className="text-lg text-slate-800 font-semibold mb-2">
            Usuario nao reconhecido contacte, o administrador
          </p>
          <p className="text-sm text-slate-500 mb-8">
            O acesso ao SIGMA é permitido apenas a utilizadores previamente cadastrados e autorizados.
          </p>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors font-medium text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserNotRegisteredError;