import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import { StatCard } from "@/components/StatCard";
import { DiasTrabalhadosConfig } from "@/components/DiasTrabalhadosConfig";
import { TrendingUp, TrendingDown, DollarSign, Calendar, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { format, startOfMonth, endOfMonth, subMonths, addMonths, startOfYear, isFuture, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatCurrency } from "@/lib/formatters";

interface FinancialData {
  receitasDia: number;
  despesasDia: number;
  lucroDia: number;
  receitasMes: number;
  despesasFixasMes: number;
  despesasVariaveisMes: number;
  despesasMes: number;
  lucroMes: number;
  totalAcumuladoAno: number;
  metaDiaria: number;
  diasTrabalhadosMes: number;
}

export default function Dashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [planoAtivo, setPlanoAtivo] = useState<boolean>(false);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [financialData, setFinancialData] = useState<FinancialData>({
    receitasDia: 0,
    despesasDia: 0,
    lucroDia: 0,
    receitasMes: 0,
    despesasFixasMes: 0,
    despesasVariaveisMes: 0,
    despesasMes: 0,
    lucroMes: 0,
    totalAcumuladoAno: 0,
    metaDiaria: 0,
    diasTrabalhadosMes: 22,
  });
  const [chartData, setChartData] = useState<any[]>([]);
  const [monthlyEvolutionData, setMonthlyEvolutionData] = useState<any[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      checkPlanoAtivo();
      fetchFinancialData();
      fetchMonthlyEvolution();
    }
  }, [user, selectedMonth]);

  const checkPlanoAtivo = async () => {
    try {
      setLoadingPlan(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("plano_ativo")
        .eq("id", user?.id)
        .single();

      if (error) throw error;
      setPlanoAtivo(data?.plano_ativo || false);
    } catch (error) {
      console.error("Erro ao verificar plano:", error);
      setPlanoAtivo(false);
    } finally {
      setLoadingPlan(false);
    }
  };

  const fetchFinancialData = async () => {
    const hoje = format(new Date(), "yyyy-MM-dd");
    
    // Buscar dias trabalhados do perfil do usuário
    const { data: profileData } = await supabase
      .from("profiles")
      .select("dias_trabalhados_mes")
      .eq("id", user?.id)
      .single();

    const diasTrabalhadosMes = profileData?.dias_trabalhados_mes || 22;
    
    // Parse selectedMonth correctly to avoid timezone issues
    const [year, month] = selectedMonth.split('-').map(Number);
    const selectedDate = new Date(year, month - 1, 1); // month - 1 because JS uses 0-11 for months
    
    const inicioMes = format(startOfMonth(selectedDate), "yyyy-MM-dd");
    const fimMes = format(endOfMonth(selectedDate), "yyyy-MM-dd");
    
    // Use the year from selectedDate for annual totals
    const selectedYear = year;
    const inicioAnoSelecionado = `${selectedYear}-01-01`;
    const fimAnoSelecionado = `${selectedYear}-12-31`;

    // Check if selected month is in the future
    const isSelectedMonthFuture = isFuture(selectedDate) && !isToday(selectedDate);

    // Receitas do dia (only for current or past months)
    let receitasDia = [];
    if (!isSelectedMonthFuture) {
      const { data } = await supabase
        .from("receitas")
        .select("valor")
        .eq("user_id", user?.id)
        .eq("data", hoje);
      receitasDia = data || [];
    }

    // Despesas do dia (APENAS VARIÁVEIS e excluindo categoria "contas", only for current or past months)
    let despesasDia = [];
    if (!isSelectedMonthFuture) {
      const { data } = await supabase
        .from("despesas")
        .select("valor, categoria")
        .eq("user_id", user?.id)
        .eq("data", hoje)
        .eq("tipo", "variavel")
        .neq("categoria", "contas");
      despesasDia = data || [];
    }

    // Receitas do mês
    const { data: receitasMes } = await supabase
      .from("receitas")
      .select("valor")
      .eq("user_id", user?.id)
      .gte("data", inicioMes)
      .lte("data", fimMes);

    // Despesas fixas do mês
    const { data: despesasFixasMes } = await supabase
      .from("despesas")
      .select("valor")
      .eq("user_id", user?.id)
      .gte("data", inicioMes)
      .lte("data", fimMes)
      .eq("tipo", "fixa");

    // Despesas variáveis do mês
    const { data: despesasVariaveisMes } = await supabase
      .from("despesas")
      .select("valor")
      .eq("user_id", user?.id)
      .gte("data", inicioMes)
      .lte("data", fimMes)
      .eq("tipo", "variavel");

    // Receitas do ano (based on selected month's year)
    const { data: receitasAno } = await supabase
      .from("receitas")
      .select("valor")
      .eq("user_id", user?.id)
      .gte("data", inicioAnoSelecionado)
      .lte("data", fimAnoSelecionado);

    // Despesas do ano (based on selected month's year)
    const { data: despesasAno } = await supabase
      .from("despesas")
      .select("valor")
      .eq("user_id", user?.id)
      .gte("data", inicioAnoSelecionado)
      .lte("data", fimAnoSelecionado);

    const totalReceitasDia = receitasDia?.reduce((acc, r) => acc + Number(r.valor), 0) || 0;
    const totalDespesasDia = despesasDia?.reduce((acc, d) => acc + Number(d.valor), 0) || 0;
    const totalReceitasMes = receitasMes?.reduce((acc, r) => acc + Number(r.valor), 0) || 0;
    const totalDespesasFixasMes = despesasFixasMes?.reduce((acc, d) => acc + Number(d.valor), 0) || 0;
    const totalDespesasVariaveisMes = despesasVariaveisMes?.reduce((acc, d) => acc + Number(d.valor), 0) || 0;
    const totalDespesasMes = totalDespesasFixasMes + totalDespesasVariaveisMes;
    const totalReceitasAno = receitasAno?.reduce((acc, r) => acc + Number(r.valor), 0) || 0;
    const totalDespesasAno = despesasAno?.reduce((acc, d) => acc + Number(d.valor), 0) || 0;

    const metaDiaria = diasTrabalhadosMes > 0 ? totalDespesasMes / diasTrabalhadosMes : 0;

    setFinancialData({
      receitasDia: totalReceitasDia,
      despesasDia: totalDespesasDia,
      lucroDia: totalReceitasDia - metaDiaria,
      receitasMes: totalReceitasMes,
      despesasFixasMes: totalDespesasFixasMes,
      despesasVariaveisMes: totalDespesasVariaveisMes,
      despesasMes: totalDespesasMes,
      lucroMes: totalReceitasMes - totalDespesasMes,
      totalAcumuladoAno: totalReceitasAno - totalDespesasAno,
      metaDiaria,
      diasTrabalhadosMes,
    });

    // Dados para o gráfico (últimos 7 dias do mês selecionado ou do fim do mês)
    const endOfSelectedMonth = endOfMonth(selectedDate);
    const referenceDate = isFuture(endOfSelectedMonth) ? new Date() : endOfSelectedMonth;
    
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(referenceDate);
      date.setDate(date.getDate() - (6 - i));
      return format(date, "yyyy-MM-dd");
    });

    const chartPromises = last7Days.map(async (dateStr) => {
      // Buscar apenas receitas, usando comparação exata de data (yyyy-MM-dd)
      // Isso garante que receitas com datas manuais apareçam corretamente
      const { data: receitas } = await supabase
        .from("receitas")
        .select("valor, data")
        .eq("user_id", user?.id)
        .eq("data", dateStr);

      const totalReceitas = receitas?.reduce((acc, r) => acc + Number(r.valor), 0) || 0;
      
      // Lucro = Receitas do dia - Meta diária
      const lucroDoDia = totalReceitas - metaDiaria;

      return {
        date: format(new Date(dateStr + "T12:00:00"), "dd/MM", { locale: ptBR }),
        receitas: totalReceitas,
        metaDiaria: metaDiaria, // Valor constante igual em todos os dias
        lucro: lucroDoDia,
      };
    });

    const chartDataResult = await Promise.all(chartPromises);
    setChartData(chartDataResult);
  };

  const fetchMonthlyEvolution = async () => {
    // Parse selectedMonth to get the reference date
    const [year, month] = selectedMonth.split('-').map(Number);
    const selectedDate = new Date(year, month - 1, 1);
    
    const last12Months = Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(selectedDate, 11 - i);
      return {
        date: date,
        monthKey: format(date, "yyyy-MM"),
        monthLabel: format(date, "MMM/yy", { locale: ptBR }),
      };
    });

    const evolutionPromises = last12Months.map(async (month) => {
      const inicioMes = format(startOfMonth(month.date), "yyyy-MM-dd");
      const fimMes = format(endOfMonth(month.date), "yyyy-MM-dd");

      const { data: receitas } = await supabase
        .from("receitas")
        .select("valor")
        .eq("user_id", user?.id)
        .gte("data", inicioMes)
        .lte("data", fimMes);

      const { data: despesas } = await supabase
        .from("despesas")
        .select("valor")
        .eq("user_id", user?.id)
        .gte("data", inicioMes)
        .lte("data", fimMes);

      const totalReceitas = receitas?.reduce((acc, r) => acc + Number(r.valor), 0) || 0;
      const totalDespesas = despesas?.reduce((acc, d) => acc + Number(d.valor), 0) || 0;

      return {
        month: month.monthLabel,
        receitas: totalReceitas,
        despesas: totalDespesas,
        lucro: totalReceitas - totalDespesas,
      };
    });

    const evolutionDataResult = await Promise.all(evolutionPromises);
    setMonthlyEvolutionData(evolutionDataResult);
  };

  if (loading || loadingPlan) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 relative">
        {/* Overlay de bloqueio quando plano não está ativo */}
        {!planoAtivo && (
          <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
            <Card className="max-w-md mx-4 border-2 border-primary shadow-2xl">
              <CardHeader className="text-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <DollarSign className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-2xl">Assine para continuar</CardTitle>
              </CardHeader>
              <CardContent className="text-center space-y-4">
                <p className="text-muted-foreground">
                  Para acessar o dashboard e todas as funcionalidades do Lucralize, você precisa ativar sua assinatura.
                </p>
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-2">Apenas</p>
                  <p className="text-4xl font-bold text-primary mb-2">R$ 19,90</p>
                  <p className="text-sm text-muted-foreground">por mês</p>
                </div>
                <button
                  onClick={() => window.open("https://meu-checkout-placeholder.com", "_blank")}
                  className="w-full bg-gradient-to-r from-primary to-primary/80 text-primary-foreground font-semibold py-3 px-6 rounded-lg hover:shadow-lg transition-all duration-300 hover:scale-105"
                >
                  Assinar Agora
                </button>
                <button
                  onClick={() => navigate("/perfil")}
                  className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Ver meu perfil
                </button>
              </CardContent>
            </Card>
          </div>
        )}
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
              Dashboard Financeiro
            </h1>
            <p className="text-muted-foreground">
              {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground">Mês:</label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 36 }, (_, i) => {
                    // Create array from 12 months ago to 24 months in the future
                    const date = i < 12 
                      ? subMonths(new Date(), 12 - i)
                      : addMonths(new Date(), i - 12);
                    const monthKey = format(date, "yyyy-MM");
                    const monthLabel = format(date, "MMMM 'de' yyyy", { locale: ptBR });
                    const isCurrentMonth = monthKey === format(new Date(), "yyyy-MM");
                    return (
                      <SelectItem key={monthKey} value={monthKey}>
                        {monthLabel} {isCurrentMonth && "(Atual)"}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <DiasTrabalhadosConfig
              diasAtuais={financialData.diasTrabalhadosMes}
              userId={user?.id || ""}
              onUpdate={fetchFinancialData}
            />
          </div>
        </div>

        {/* Meta Diária */}
        <div className="mb-8">
          <Card className="p-6 border-l-4 border-l-primary bg-gradient-to-r from-primary/5 to-transparent">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold text-foreground">Meta Diária</h3>
                </div>
                <p className="text-3xl font-bold text-primary mb-1 tabular-nums">
                  {formatCurrency(financialData.metaDiaria)}
                </p>
                <p className="text-sm text-muted-foreground">
                  Você precisa faturar este valor hoje para cobrir as despesas do mês
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Métricas do Dia */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Resumo de Hoje
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard
              title="Receitas do Dia"
              value={formatCurrency(financialData.receitasDia)}
              icon={TrendingUp}
              className="border-l-4 border-l-success"
            />
            <StatCard
              title="Despesas Registradas Hoje"
              value={formatCurrency(financialData.despesasDia)}
              icon={TrendingDown}
              className="border-l-4 border-l-muted"
            />
            <StatCard
              title="Lucro Líquido do Dia"
              value={formatCurrency(financialData.lucroDia)}
              icon={DollarSign}
              trend={financialData.lucroDia >= 0 ? "Meta atingida" : "Abaixo da meta"}
              trendUp={financialData.lucroDia >= 0}
              className="border-l-4 border-l-primary"
            />
          </div>
        </div>

        {/* Métricas do Mês */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Resumo do Mês
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard
              title="Receitas do Mês"
              value={formatCurrency(financialData.receitasMes)}
              icon={TrendingUp}
              className="border-l-4 border-l-success"
            />
            <StatCard
              title="Despesas Totais do Mês"
              value={formatCurrency(financialData.despesasMes)}
              icon={TrendingDown}
              className="border-l-4 border-l-destructive"
            />
            <StatCard
              title="Lucro Líquido do Mês"
              value={formatCurrency(financialData.lucroMes)}
              icon={DollarSign}
              trend={financialData.lucroMes >= 0 ? "Positivo" : "Negativo"}
              trendUp={financialData.lucroMes >= 0}
              className="border-l-4 border-l-primary"
            />
          </div>
        </div>

        {/* Acumulado do Ano */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-primary" />
            Resultado Anual
          </h2>
          <div className="grid grid-cols-1 gap-6">
            <StatCard
              title="Acumulado do Ano"
              value={formatCurrency(financialData.totalAcumuladoAno)}
              icon={DollarSign}
              trend={financialData.totalAcumuladoAno >= 0 ? "Positivo" : "Negativo"}
              trendUp={financialData.totalAcumuladoAno >= 0}
              className="border-l-4 border-l-primary"
            />
          </div>
        </div>

        {/* Gráficos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Gráfico Diário */}
          <Card className="border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                Evolução dos Últimos 7 Dias
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="receitas"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    name="Receitas do Dia"
                  />
                  <Line
                    type="monotone"
                    dataKey="metaDiaria"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    name="Meta Diária"
                  />
                  <Line
                    type="monotone"
                    dataKey="lucro"
                    stroke="#22C55E"
                    strokeWidth={2}
                    name="Lucro do Dia"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Gráfico de Evolução Mensal */}
          <Card className="border-border shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Evolução Financeira - Últimos 12 Meses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={monthlyEvolutionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Legend />
                  <Bar dataKey="receitas" fill="#3B82F6" name="Receitas" />
                  <Bar dataKey="despesas" fill="#EF4444" name="Despesas" />
                  <Bar dataKey="lucro" fill="#22C55E" name="Lucro Líquido" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}