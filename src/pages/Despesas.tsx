import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, TrendingDown, Pencil } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Switch } from "@/components/ui/switch";
import { formatCurrency } from "@/lib/formatters";
import { despesaSchema, despesaParceladaSchema } from "@/lib/validations";

interface Despesa {
  id: string;
  valor: number;
  data: string;
  descricao: string;
  categoria: string;
  tipo: "fixa" | "variavel";
  recorrente: boolean;
}

interface DespesaParcelada {
  id: string;
  valor_total: number;
  numero_parcelas: number;
  valor_parcela: number;
  data_inicio: string;
}

export default function Despesas() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [valor, setValor] = useState("");
  const [data, setData] = useState(format(new Date(), "yyyy-MM-dd"));
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [tipo, setTipo] = useState<"fixa" | "variavel">("variavel");
  const [recorrente, setRecorrente] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isParcelado, setIsParcelado] = useState(false);
  const [numeroParcelas, setNumeroParcelas] = useState("");
  const [valorTotal, setValorTotal] = useState("");
  const [valorParcela, setValorParcela] = useState("");
  const [despesasParceladas, setDespesasParceladas] = useState<DespesaParcelada[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      fetchDespesas();
      fetchDespesasParceladas();
    }
  }, [user]);

  const fetchDespesas = async () => {
    const { data, error} = await supabase
      .from("despesas")
      .select("*")
      .eq("user_id", user?.id)
      .order("data", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar despesas");
      return;
    }

    setDespesas((data || []) as Despesa[]);
  };

  const fetchDespesasParceladas = async () => {
    const { data, error } = await supabase
      .from("despesas_parceladas")
      .select("*")
      .eq("user_id", user?.id)
      .order("data_inicio", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar despesas parceladas");
      return;
    }

    setDespesasParceladas((data || []) as DespesaParcelada[]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (isParcelado) {
        const validation = despesaParceladaSchema.safeParse({
          valorTotal: parseFloat(valorTotal),
          numeroParcelas: parseInt(numeroParcelas),
          valorParcela: parseFloat(valorParcela),
          dataInicio: data,
          descricao,
          categoria,
        });

        if (!validation.success) {
          const firstError = validation.error.errors[0];
          toast.error(firstError.message);
          return;
        }

        const validatedData = validation.data;

        const { error: parceladaError } = await supabase
          .from("despesas_parceladas")
          .insert({
            user_id: user?.id,
            valor_total: validatedData.valorTotal,
            numero_parcelas: validatedData.numeroParcelas,
            valor_parcela: validatedData.valorParcela,
            data_inicio: validatedData.dataInicio,
          });

        if (parceladaError) throw parceladaError;

        const parcelas = [];
        for (let i = 0; i < validatedData.numeroParcelas; i++) {
          const parcelaDate = new Date(validatedData.dataInicio);
          parcelaDate.setMonth(parcelaDate.getMonth() + i);
          
          parcelas.push({
            user_id: user?.id,
            valor: validatedData.valorParcela,
            data: format(parcelaDate, "yyyy-MM-dd"),
            descricao: `${validatedData.descricao} - Parcela ${i + 1}/${validatedData.numeroParcelas}`,
            categoria: validatedData.categoria,
            tipo: "fixa" as const,
            recorrente: false,
          });
        }

        const { error: despesasError } = await supabase
          .from("despesas")
          .insert(parcelas);

        if (despesasError) throw despesasError;

        toast.success(`Despesa parcelada em ${validatedData.numeroParcelas}x criada com sucesso!`);
      } else {
        const validation = despesaSchema.safeParse({
          valor: parseFloat(valor),
          data,
          descricao,
          categoria,
          tipo,
          recorrente,
        });

        if (!validation.success) {
          const firstError = validation.error.errors[0];
          toast.error(firstError.message);
          return;
        }

        const validatedData = validation.data;

        if (editingId) {
          const { error } = await supabase
            .from("despesas")
            .update({
              valor: validatedData.valor,
              data: validatedData.data,
              descricao: validatedData.descricao,
              categoria: validatedData.categoria,
              tipo: validatedData.tipo,
              recorrente: validatedData.recorrente,
            })
            .eq("id", editingId);

          if (error) throw error;
          toast.success("Despesa atualizada com sucesso!");
        } else {
          const { error } = await supabase.from("despesas").insert({
            user_id: user?.id,
            valor: validatedData.valor,
            data: validatedData.data,
            descricao: validatedData.descricao,
            categoria: validatedData.categoria,
            tipo: validatedData.tipo,
            recorrente: validatedData.recorrente,
          });

          if (error) throw error;
          toast.success("Despesa adicionada com sucesso!");
        }
      }

      setValor("");
      setValorTotal("");
      setValorParcela("");
      setNumeroParcelas("");
      setData(format(new Date(), "yyyy-MM-dd"));
      setDescricao("");
      setCategoria("");
      setTipo("variavel");
      setRecorrente(false);
      setIsParcelado(false);
      setEditingId(null);
      fetchDespesas();
      fetchDespesasParceladas();
    } catch (error: any) {
      toast.error(error.message || "Erro ao salvar despesa");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (despesa: Despesa) => {
    setValor(despesa.valor.toString());
    setData(despesa.data);
    setDescricao(despesa.descricao || "");
    setCategoria(despesa.categoria);
    setTipo(despesa.tipo);
    setRecorrente(despesa.recorrente);
    setIsParcelado(false);
    setEditingId(despesa.id);
  };

  const handleCancelEdit = () => {
    setValor("");
    setValorTotal("");
    setValorParcela("");
    setNumeroParcelas("");
    setData(format(new Date(), "yyyy-MM-dd"));
    setDescricao("");
    setCategoria("");
    setTipo("variavel");
    setRecorrente(false);
    setIsParcelado(false);
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("despesas").delete().eq("id", id);

      if (error) throw error;

      toast.success("Despesa removida com sucesso!");
      fetchDespesas();
    } catch (error: any) {
      toast.error(error.message || "Erro ao remover despesa");
    }
  };

  const handleDeleteParcelada = async (id: string) => {
    try {
      const parcelada = despesasParceladas.find(p => p.id === id);
      if (!parcelada) return;

      const despesasToDelete = despesas.filter(d => 
        d.descricao.includes("Parcela") && 
        d.data >= parcelada.data_inicio
      );

      if (despesasToDelete.length > 0) {
        const { error: despesasError } = await supabase
          .from("despesas")
          .delete()
          .in("id", despesasToDelete.map(d => d.id));

        if (despesasError) throw despesasError;
      }

      const { error } = await supabase
        .from("despesas_parceladas")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Despesa parcelada e todas suas parcelas removidas!");
      fetchDespesas();
      fetchDespesasParceladas();
    } catch (error: any) {
      toast.error(error.message || "Erro ao remover despesa parcelada");
    }
  };

  if (loading) return null;
  if (!user) return null;

  const totalDespesas = despesas.reduce((acc, d) => acc + Number(d.valor), 0);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-destructive to-destructive/80 bg-clip-text text-transparent">
            Gerenciar Despesas
          </h1>
          <p className="text-muted-foreground">Adicione e acompanhe suas despesas</p>
        </div>

        {despesas.some(d => d.categoria === "contas" && d.recorrente) && (
          <Card className="mb-6 border-border bg-muted/30">
            <CardContent className="py-3 px-4">
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0">
                  <span className="text-muted-foreground text-xs">ℹ️</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Lembre-se de atualizar os valores das contas recorrentes deste mês
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-1 border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {editingId ? (
                  <>
                    <Pencil className="w-5 h-5 text-destructive" />
                    Editar Despesa
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 text-destructive" />
                    Nova Despesa
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border border-border">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="parcelado" className="font-semibold">Despesa Parcelada</Label>
                    <p className="text-xs text-muted-foreground">
                      Divida o pagamento em várias parcelas mensais
                    </p>
                  </div>
                  <Switch
                    id="parcelado"
                    checked={isParcelado}
                    onCheckedChange={setIsParcelado}
                    disabled={submitting || editingId !== null}
                  />
                </div>

                {isParcelado ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="valorTotal">Valor Total (R$)</Label>
                      <Input
                        id="valorTotal"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={valorTotal}
                        onChange={(e) => setValorTotal(e.target.value)}
                        required
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numeroParcelas">Número de Parcelas</Label>
                      <Input
                        id="numeroParcelas"
                        type="number"
                        min="2"
                        max="60"
                        placeholder="Ex: 12"
                        value={numeroParcelas}
                        onChange={(e) => setNumeroParcelas(e.target.value)}
                        required
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="valorParcela">Valor da Parcela (R$)</Label>
                      <Input
                        id="valorParcela"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Digite o valor da parcela"
                        value={valorParcela}
                        onChange={(e) => setValorParcela(e.target.value)}
                        required
                        disabled={submitting}
                      />
                      {valorParcela && numeroParcelas && (
                        <p className="text-xs text-muted-foreground">
                          Total: {numeroParcelas}x de {formatCurrency(parseFloat(valorParcela))} = {formatCurrency(parseFloat(valorParcela) * parseInt(numeroParcelas))}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="data">Data da 1ª Parcela</Label>
                      <Input
                        id="data"
                        type="date"
                        value={data}
                        onChange={(e) => setData(e.target.value)}
                        required
                        disabled={submitting}
                      />
                    </div>
                  </>
                ) : (
                  <>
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
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="categoria">Categoria</Label>
                  <Select 
                    value={categoria} 
                    onValueChange={(value) => {
                      setCategoria(value);
                      if (value === "contas" && !isParcelado) {
                        setTipo("variavel");
                        setRecorrente(true);
                      }
                    }} 
                    disabled={submitting}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione uma categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contas">Contas (Água, Luz, Internet, etc.)</SelectItem>
                      <SelectItem value="aluguel">Aluguel</SelectItem>
                      <SelectItem value="energia">Energia</SelectItem>
                      <SelectItem value="internet">Internet</SelectItem>
                      <SelectItem value="produtos">Produtos</SelectItem>
                      <SelectItem value="limpeza">Limpeza</SelectItem>
                      <SelectItem value="salarios">Salários</SelectItem>
                      <SelectItem value="marketing">Marketing</SelectItem>
                      <SelectItem value="manutencao">Manutenção</SelectItem>
                      <SelectItem value="outros">Outros</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="descricao">Descrição</Label>
                  <Input
                    id="descricao"
                    placeholder="Ex: Conta de luz"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    disabled={submitting}
                  />
                </div>

                {!isParcelado && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="tipo">Tipo</Label>
                      <Select
                        value={tipo}
                        onValueChange={(value: "fixa" | "variavel") => setTipo(value)}
                        disabled={submitting || categoria === "contas"}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixa">Fixa</SelectItem>
                          <SelectItem value="variavel">Variável</SelectItem>
                        </SelectContent>
                      </Select>
                      {categoria === "contas" && (
                        <p className="text-xs text-muted-foreground">
                          Valor variável • atualizar mensalmente
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="recorrente">Despesa Recorrente</Label>
                        {categoria === "contas" && (
                          <p className="text-xs text-muted-foreground">
                            Contas ocorrem todo mês (valor variável)
                          </p>
                        )}
                      </div>
                      <Switch
                        id="recorrente"
                        checked={recorrente}
                        onCheckedChange={setRecorrente}
                        disabled={submitting || categoria === "contas"}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Button type="submit" className="w-full bg-destructive hover:bg-destructive/90" disabled={submitting}>
                    {submitting ? "Salvando..." : editingId ? "Atualizar Despesa" : "Adicionar Despesa"}
                  </Button>
                  {editingId && (
                    <Button type="button" variant="outline" className="w-full" onClick={handleCancelEdit} disabled={submitting}>
                      Cancelar Edição
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-destructive" />
                  Suas Despesas
                </span>
                <span className="text-lg font-semibold text-destructive">
                  Total: {formatCurrency(totalDespesas)}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {despesasParceladas.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
                    <span className="h-px flex-1 bg-border"></span>
                    Despesas Parceladas
                    <span className="h-px flex-1 bg-border"></span>
                  </h3>
                  <div className="space-y-2">
                    {despesasParceladas.map((parcelada) => (
                      <div
                        key={parcelada.id}
                        className="flex items-center justify-between p-4 rounded-lg bg-primary/5 border border-primary/20"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {formatCurrency(parcelada.valor_total)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              em {parcelada.numero_parcelas}x de {formatCurrency(parcelada.valor_parcela)}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Início: {format(new Date(parcelada.data_inicio), "dd/MM/yyyy", { locale: ptBR })}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteParcelada(parcelada.id)}
                          className="text-destructive hover:text-destructive/80"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {despesas.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhuma despesa cadastrada ainda.
                  </p>
                ) : (
                  despesas.map((despesa) => (
                    <div
                      key={despesa.id}
                      className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {formatCurrency(despesa.valor)}
                          </span>
                          {despesa.descricao.includes("Parcela") && (
                            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">
                              {despesa.descricao.match(/Parcela \d+\/\d+/)?.[0]}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-foreground">
                          {despesa.descricao || despesa.categoria}
                        </p>
                        <div className="flex gap-2 mt-1">
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(despesa.data), "dd/MM/yyyy", { locale: ptBR })}
                          </span>
                          <span className="text-xs text-muted-foreground">•</span>
                          <span className="text-xs text-muted-foreground capitalize">
                            {despesa.categoria}
                          </span>
                          <span className="text-xs text-muted-foreground">•</span>
                          <span className="text-xs text-muted-foreground capitalize">
                            {despesa.tipo}
                          </span>
                          {despesa.recorrente && (
                            <>
                              <span className="text-xs text-muted-foreground">•</span>
                              <span className="text-xs text-primary">Recorrente</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!despesa.descricao.includes("Parcela") && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(despesa)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(despesa.id)}
                          className="text-destructive hover:text-destructive/80"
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
