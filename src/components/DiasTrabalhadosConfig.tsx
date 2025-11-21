import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { diasTrabalhadosSchema } from "@/lib/validations";

interface DiasTrabalhadosConfigProps {
  diasAtuais: number;
  userId: string;
  onUpdate: () => void;
}

export const DiasTrabalhadosConfig = ({
  diasAtuais,
  userId,
  onUpdate,
}: DiasTrabalhadosConfigProps) => {
  const [dias, setDias] = useState(diasAtuais);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    // Validate input data
    const validation = diasTrabalhadosSchema.safeParse({ dias });

    if (!validation.success) {
      const firstError = validation.error.errors[0];
      toast.error(firstError.message);
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ dias_trabalhados_mes: validation.data.dias })
        .eq("id", userId);

      if (error) throw error;

      toast.success("Dias trabalhados atualizados com sucesso!");
      setOpen(false);
      onUpdate();
    } catch (error) {
      toast.error("Erro ao atualizar dias trabalhados");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Settings className="w-4 h-4" />
          {diasAtuais} dias/mês
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configurar Dias Trabalhados</DialogTitle>
          <DialogDescription>
            Defina quantos dias você trabalha por mês. Este valor será usado
            para calcular sua meta diária.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="dias">Dias trabalhados no mês</Label>
            <Input
              id="dias"
              type="number"
              min="1"
              max="31"
              value={dias}
              onChange={(e) => setDias(parseInt(e.target.value) || 0)}
              placeholder="Ex: 22"
            />
          </div>
          <Button onClick={handleSave} disabled={loading} className="w-full">
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
