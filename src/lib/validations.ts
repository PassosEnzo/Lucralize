import { z } from "zod";

// Authentication validation schemas
export const authSchema = z.object({
  email: z
    .string()
    .trim()
    .email({ message: "E-mail inválido" })
    .max(255, { message: "E-mail muito longo" }),
  nome: z
    .string()
    .trim()
    .min(2, { message: "Nome deve ter no mínimo 2 caracteres" })
    .max(100, { message: "Nome muito longo" }),
  cpf: z
    .string()
    .trim()
    .regex(/^\d{11}$/, { message: "CPF deve conter 11 dígitos" })
    .refine((cpf) => {
      // Validação básica de CPF
      if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
      
      let soma = 0;
      let resto;
      
      for (let i = 1; i <= 9; i++) 
        soma += parseInt(cpf.substring(i - 1, i)) * (11 - i);
      resto = (soma * 10) % 11;
      if (resto === 10 || resto === 11) resto = 0;
      if (resto !== parseInt(cpf.substring(9, 10))) return false;
      
      soma = 0;
      for (let i = 1; i <= 10; i++) 
        soma += parseInt(cpf.substring(i - 1, i)) * (12 - i);
      resto = (soma * 10) % 11;
      if (resto === 10 || resto === 11) resto = 0;
      if (resto !== parseInt(cpf.substring(10, 11))) return false;
      
      return true;
    }, { message: "CPF inválido" }),
  senha: z
    .string()
    .min(6, { message: "Senha deve ter no mínimo 6 caracteres" })
    .max(100, { message: "Senha muito longa" }),
});

export const loginSchema = z.object({
  email: z.string().trim().email({ message: "E-mail inválido" }),
  senha: z.string().min(1, { message: "Senha é obrigatória" }),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email({ message: "E-mail inválido" }),
});

// Financial entries validation schema
export const financeSchema = z.object({
  valor: z
    .number({ invalid_type_error: "Valor deve ser um número" })
    .positive({ message: "Valor deve ser positivo" })
    .max(999999999, { message: "Valor muito alto" }),
  descricao: z
    .string()
    .trim()
    .min(1, { message: "Descrição é obrigatória" })
    .max(500, { message: "Descrição muito longa" }),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Data inválida" }),
});

// Despesas-specific schema (extends finance schema)
export const despesaSchema = financeSchema.extend({
  categoria: z
    .string()
    .min(1, { message: "Categoria é obrigatória" })
    .max(50, { message: "Categoria muito longa" }),
  tipo: z.enum(["fixa", "variavel"], {
    errorMap: () => ({ message: "Tipo deve ser 'fixa' ou 'variavel'" }),
  }),
  recorrente: z.boolean(),
});

// Despesas parceladas validation
export const despesaParceladaSchema = z.object({
  valorTotal: z
    .number({ invalid_type_error: "Valor total deve ser um número" })
    .positive({ message: "Valor total deve ser positivo" })
    .max(999999999, { message: "Valor muito alto" }),
  numeroParcelas: z
    .number({ invalid_type_error: "Número de parcelas deve ser um número" })
    .int({ message: "Deve ser um número inteiro" })
    .min(2, { message: "Mínimo de 2 parcelas" })
    .max(60, { message: "Máximo de 60 parcelas" }),
  valorParcela: z
    .number({ invalid_type_error: "Valor da parcela deve ser um número" })
    .positive({ message: "Valor da parcela deve ser positivo" }),
  dataInicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Data inválida" }),
  descricao: z
    .string()
    .trim()
    .min(1, { message: "Descrição é obrigatória" })
    .max(500, { message: "Descrição muito longa" }),
  categoria: z
    .string()
    .min(1, { message: "Categoria é obrigatória" })
    .max(50, { message: "Categoria muito longa" }),
});

// Profile settings validation
export const diasTrabalhadosSchema = z.object({
  dias: z
    .number({ invalid_type_error: "Deve ser um número" })
    .int({ message: "Deve ser um número inteiro" })
    .min(1, { message: "Mínimo de 1 dia" })
    .max(31, { message: "Máximo de 31 dias" }),
});
