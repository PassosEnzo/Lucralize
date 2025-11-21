import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, TrendingUp, Pencil } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatCurrency } from "@/lib/formatters";
import { financeSchema } from "@/lib/validations";

interface Receita {
  id: string;
  valor: number;
  data: string;
  descricao: string;
}

export default function Receitas() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [valor, setValor] = useState("");
  const [data, setData] = useState(format(new Date(), "yyyy-MM-dd"));
  const [descricao, setDescricao] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      fetchReceitas();
    }
  }, [user]);

  const fetchReceitas = async () => {
    const { data, error } = await supabase
      .from("receitas")
      .select("*")
      .eq("user_id", user?.id)
      .order("data", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar receitas");
      return;
    }

    setReceitas(data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Validate input data
      const validation = financeSchema.safeParse({
        valor: parseFloat(valor),
        data,
        descricao,
      });

      if (!validation.success) {
        const firstError = validation.error.errors[0];
        toast.error(firstError.message);
        return;
      }

      const validatedData = validation.data;

      if (editingId) {
        const { error } = await supabase
          .from("receitas")
          .update({
            valor: validatedData.valor,
            data: validatedData.data,
            descricao: validatedData.descricao,
          })
          .eq("id", editingId);

        if (error) throw error;
        toast.success("Receita atualizada com sucesso!");
      } else {
        const { error } = await supabase.from("receitas").insert({
          user_id: user?.id,
          valor: validatedData.valor,
          data: validatedData.data,
          descricao: validatedData.descricao,
        });

        if (error) throw error;
        toast.success("Receita adicionada com sucesso!");
      }

      setValor("");
      setData(format(new Date(), "yyyy-MM-dd"));
      setDescricao("");
      setEditingId(null);
      fetchReceitas();
    } catch (error: any) {
      toast.error(error.message || "Erro ao salvar receita");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (receita: Receita) => {
    setValor(receita.valor.toString());
    setData(receita.data);
    setDescricao(receita.descricao);
    setEditingId(receita.id);
  };

  const handleCancelEdit = () => {
    setValor("");
    setData(format(new Date(), "yyyy-MM-dd"));
    setDescricao("");
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("receitas").delete().eq("id", id);

      if (error) throw error;

      toast.success("Receita removida com sucesso!");
      fetchReceitas();
    } catch (error: any) {
      toast.error(error.message || "Erro ao remover receita");
    }
  };

  if (loading) return null;
  if (!user) return null;

  const totalReceitas = receitas.reduce((acc, r) => acc + Number(r.valor), 0);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-success to-success/80 bg-clip-text text-transparent">
            Gerenciar Receitas
          </h1>
          <p className="text-muted-foreground">Adicione e acompanhe suas receitas</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulário */}
          <Card className="lg:col-span-1 border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {editingId ? (
                  <>
                    <Pencil className="w-5 h-5 text-success" />
                    Editar Receita
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 text-success" />
                    Nova Receita
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="valor">Valor (R$)</Label>
                  <Input
                    id="valor"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="data">Data</Label>
                  <Input
                    id="data"
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descricao">Descrição</Label>
                  <Input
                    id="descricao"
                    placeholder="Ex: Corte masculino"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Button
                    type="submit"
                    className="w-full bg-success hover:bg-success/90"
                    disabled={submitting}
                  >
                    {submitting
                      ? editingId
                        ? "Atualizando..."
                        : "Adicionando..."
                      : editingId
                      ? "Atualizar Receita"
                      : "Adicionar Receita"}
                  </Button>
                  {editingId && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={handleCancelEdit}
                      disabled={submitting}
                    >
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Lista de Receitas */}
          <Card className="lg:col-span-2 border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-success" />
                  Receitas Registradas
                </span>
                <span className="text-lg font-bold text-success">
                  Total: {formatCurrency(totalReceitas)}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {receitas.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhuma receita registrada ainda
                  </p>
                ) : (
                  receitas.map((receita) => (
                    <div
                      key={receita.id}
                      className="flex items-center justify-between p-4 bg-secondary rounded-lg border border-border hover:border-success/50 transition-colors"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{receita.descricao}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(receita.data), "dd 'de' MMMM 'de' yyyy", {
                            locale: ptBR,
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-lg font-bold text-success tabular-nums">
                          {formatCurrency(Number(receita.valor))}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(receita)}
                          className="hover:bg-success/10 hover:text-success"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(receita.id)}
                          className="hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}