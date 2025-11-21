import { useState, useEffect } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, nome: string, cpf: string, senha: string) => {
    try {
      // Verificar se CPF já existe
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('cpf')
        .eq('cpf', cpf)
        .maybeSingle();

      if (existingProfile) {
        toast.error("CPF já cadastrado no sistema");
        throw new Error("CPF já cadastrado");
      }

      const redirectUrl = `${window.location.origin}/`;
      
      const { error, data } = await supabase.auth.signUp({
        email,
        password: senha,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            nome,
            cpf,
            tipo: 'proprietario'
          }
        }
      });

      if (error) throw error;

      // Atualizar o profile com o CPF
      if (data.user) {
        await supabase
          .from('profiles')
          .update({ cpf })
          .eq('id', data.user.id);
      }

      toast.success("Conta criada com sucesso!");
      navigate("/");
    } catch (error: any) {
      if (error.message === "CPF já cadastrado") {
        // Já mostrou o toast
      } else {
        toast.error(error.message || "Erro ao criar conta");
      }
      throw error;
    }
  };

  const signIn = async (email: string, senha: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: senha,
      });

      if (error) {
        toast.error("E-mail ou senha incorretos");
        throw error;
      }

      toast.success("Login realizado com sucesso!");
      navigate("/");
    } catch (error: any) {
      if (!error.message.includes("E-mail ou senha")) {
        toast.error("E-mail ou senha incorretos");
      }
      throw error;
    }
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?reset=true`,
      });

      if (error) throw error;

      toast.success("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
    } catch (error: any) {
      toast.error("Erro ao enviar e-mail de recuperação");
      throw error;
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      toast.success("Logout realizado com sucesso!");
      navigate("/auth");
    } catch (error: any) {
      toast.error(error.message || "Erro ao fazer logout");
    }
  };

  return {
    user,
    session,
    loading,
    signUp,
    signIn,
    signOut,
    resetPassword,
  };
};