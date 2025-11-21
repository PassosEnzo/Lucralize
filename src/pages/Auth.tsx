import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { authSchema, loginSchema, resetPasswordSchema } from "@/lib/validations";

type AuthMode = "login" | "signup" | "reset";

export default function Auth() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, signUp, resetPassword, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [user, navigate]);

  useEffect(() => {
    if (searchParams.get("reset") === "true") {
      setMode("reset");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === "login") {
        const validation = loginSchema.safeParse({ email, senha });
        if (!validation.success) {
          const firstError = validation.error.errors[0];
          toast.error(firstError.message);
          return;
        }
        await signIn(email, senha);
      } else if (mode === "signup") {
        const validation = authSchema.safeParse({ email, nome, cpf, senha });
        if (!validation.success) {
          const firstError = validation.error.errors[0];
          toast.error(firstError.message);
          return;
        }
        await signUp(email, nome, cpf, senha);
      } else if (mode === "reset") {
        const validation = resetPasswordSchema.safeParse({ email });
        if (!validation.success) {
          const firstError = validation.error.errors[0];
          toast.error(firstError.message);
          return;
        }
        await resetPassword(email);
        setMode("login");
      }
    } catch (error) {
      // Error already handled by useAuth with toast
    } finally {
      setLoading(false);
    }
  };

  const formatCpf = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    return numbers.slice(0, 11);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-hero p-4">
      <Card className="w-full max-w-md border-border shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <Logo />
          </div>
          <CardTitle className="text-2xl font-bold">
            {mode === "login" && "Bem-vindo de volta"}
            {mode === "signup" && "Criar conta"}
            {mode === "reset" && "Recuperar senha"}
          </CardTitle>
          <CardDescription>
            {mode === "login" && "Entre com suas credenciais para acessar o sistema"}
            {mode === "signup" && "Preencha os dados para criar sua conta"}
            {mode === "reset" && "Digite seu e-mail para receber instruções de recuperação"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {mode === "signup" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="nome">Nome completo</Label>
                  <Input
                    id="nome"
                    placeholder="Digite seu nome completo"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cpf">CPF</Label>
                  <Input
                    id="cpf"
                    placeholder="Digite apenas os números"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    required
                    disabled={loading}
                    maxLength={11}
                  />
                  {cpf.length > 0 && cpf.length !== 11 && (
                    <p className="text-xs text-muted-foreground">
                      {11 - cpf.length} dígitos restantes
                    </p>
                  )}
                </div>
              </>
            )}

            {mode !== "reset" && (
              <div className="space-y-2">
                <Label htmlFor="senha">Senha</Label>
                <Input
                  id="senha"
                  type="password"
                  placeholder="Digite sua senha"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full bg-primary hover:bg-primary/90"
              disabled={loading}
            >
              {loading ? "Processando..." : mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar"}
            </Button>
          </form>

          <div className="mt-4 space-y-2 text-center text-sm">
            {mode === "login" && (
              <>
                <button
                  type="button"
                  onClick={() => setMode("reset")}
                  className="text-primary hover:underline block w-full"
                  disabled={loading}
                >
                  Esqueci minha senha
                </button>
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className="text-primary hover:underline block w-full"
                  disabled={loading}
                >
                  Não tem uma conta? Cadastre-se
                </button>
              </>
            )}
            {(mode === "signup" || mode === "reset") && (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="text-primary hover:underline block w-full"
                disabled={loading}
              >
                Já tem uma conta? Faça login
              </button>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-border">
            <Button
              type="button"
              onClick={() => window.open('https://meu-checkout-placeholder.com', '_blank')}
              className="w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground font-semibold shadow-lg hover:shadow-xl transition-all duration-300 h-12"
              disabled={loading}
            >
              Assinar por R$19,90/mês
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
