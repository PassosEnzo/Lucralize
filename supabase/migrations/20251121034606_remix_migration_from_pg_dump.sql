--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'proprietario',
    'funcionario'
);


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  user_role public.app_role;
BEGIN
  -- Determine role from metadata
  user_role := COALESCE(NEW.raw_user_meta_data->>'tipo', 'proprietario')::public.app_role;
  
  -- Insert into profiles (keeping tipo for backward compatibility)
  INSERT INTO public.profiles (id, nome, email, tipo, cpf)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', 'Usuário'),
    NEW.email,
    user_role::text,
    NEW.raw_user_meta_data->>'cpf'
  );
  
  -- Insert into user_roles table (new secure architecture)
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, user_role);
  
  RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;


SET default_table_access_method = heap;

--
-- Name: despesas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.despesas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    valor numeric(10,2) NOT NULL,
    data date DEFAULT CURRENT_DATE NOT NULL,
    categoria text NOT NULL,
    tipo text NOT NULL,
    recorrente boolean DEFAULT false,
    descricao text,
    created_at timestamp with time zone DEFAULT now(),
    is_futura boolean DEFAULT false NOT NULL,
    CONSTRAINT despesas_tipo_check CHECK ((tipo = ANY (ARRAY['fixa'::text, 'variavel'::text]))),
    CONSTRAINT despesas_valor_check CHECK ((valor >= (0)::numeric))
);


--
-- Name: despesas_parceladas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.despesas_parceladas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    despesa_original_id uuid,
    valor_total numeric NOT NULL,
    numero_parcelas integer NOT NULL,
    juros_percentual numeric DEFAULT 0,
    valor_parcela numeric NOT NULL,
    data_inicio date NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    nome text NOT NULL,
    email text NOT NULL,
    tipo text DEFAULT 'funcionario'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    dias_trabalhados_mes integer DEFAULT 22 NOT NULL,
    cpf text,
    plano_ativo boolean DEFAULT false NOT NULL,
    CONSTRAINT profiles_tipo_check CHECK ((tipo = ANY (ARRAY['proprietario'::text, 'funcionario'::text])))
);


--
-- Name: receitas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receitas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    valor numeric(10,2) NOT NULL,
    data date DEFAULT CURRENT_DATE NOT NULL,
    descricao text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    is_futura boolean DEFAULT false NOT NULL,
    CONSTRAINT receitas_valor_check CHECK ((valor >= (0)::numeric))
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: despesas_parceladas despesas_parceladas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despesas_parceladas
    ADD CONSTRAINT despesas_parceladas_pkey PRIMARY KEY (id);


--
-- Name: despesas despesas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despesas
    ADD CONSTRAINT despesas_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_cpf_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_cpf_key UNIQUE (cpf);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: receitas receitas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receitas
    ADD CONSTRAINT receitas_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: idx_despesas_data; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_despesas_data ON public.despesas USING btree (data);


--
-- Name: idx_despesas_is_futura; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_despesas_is_futura ON public.despesas USING btree (is_futura);


--
-- Name: idx_despesas_parceladas_original_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_despesas_parceladas_original_id ON public.despesas_parceladas USING btree (despesa_original_id);


--
-- Name: idx_despesas_parceladas_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_despesas_parceladas_user_id ON public.despesas_parceladas USING btree (user_id);


--
-- Name: idx_profiles_cpf; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_cpf ON public.profiles USING btree (cpf);


--
-- Name: idx_profiles_plano_ativo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_plano_ativo ON public.profiles USING btree (plano_ativo);


--
-- Name: idx_receitas_data; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receitas_data ON public.receitas USING btree (data);


--
-- Name: idx_receitas_is_futura; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receitas_is_futura ON public.receitas USING btree (is_futura);


--
-- Name: despesas_parceladas despesas_parceladas_despesa_original_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despesas_parceladas
    ADD CONSTRAINT despesas_parceladas_despesa_original_id_fkey FOREIGN KEY (despesa_original_id) REFERENCES public.despesas(id) ON DELETE CASCADE;


--
-- Name: despesas despesas_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despesas
    ADD CONSTRAINT despesas_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: receitas receitas_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receitas
    ADD CONSTRAINT receitas_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles Users can insert their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: profiles Usuários podem atualizar seu próprio perfil; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem atualizar seu próprio perfil" ON public.profiles FOR UPDATE USING ((auth.uid() = id));


--
-- Name: despesas Usuários podem atualizar suas próprias despesas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem atualizar suas próprias despesas" ON public.despesas FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: despesas_parceladas Usuários podem atualizar suas próprias despesas parceladas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem atualizar suas próprias despesas parceladas" ON public.despesas_parceladas FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: receitas Usuários podem atualizar suas próprias receitas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem atualizar suas próprias receitas" ON public.receitas FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: despesas Usuários podem criar suas próprias despesas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem criar suas próprias despesas" ON public.despesas FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: despesas_parceladas Usuários podem criar suas próprias despesas parceladas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem criar suas próprias despesas parceladas" ON public.despesas_parceladas FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: receitas Usuários podem criar suas próprias receitas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem criar suas próprias receitas" ON public.receitas FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: despesas Usuários podem deletar suas próprias despesas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem deletar suas próprias despesas" ON public.despesas FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: despesas_parceladas Usuários podem deletar suas próprias despesas parceladas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem deletar suas próprias despesas parceladas" ON public.despesas_parceladas FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: receitas Usuários podem deletar suas próprias receitas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem deletar suas próprias receitas" ON public.receitas FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: profiles Usuários podem ver seu próprio perfil; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem ver seu próprio perfil" ON public.profiles FOR SELECT USING ((auth.uid() = id));


--
-- Name: despesas Usuários podem ver suas próprias despesas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem ver suas próprias despesas" ON public.despesas FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: despesas_parceladas Usuários podem ver suas próprias despesas parceladas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem ver suas próprias despesas parceladas" ON public.despesas_parceladas FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: receitas Usuários podem ver suas próprias receitas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Usuários podem ver suas próprias receitas" ON public.receitas FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: despesas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.despesas ENABLE ROW LEVEL SECURITY;

--
-- Name: despesas_parceladas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.despesas_parceladas ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: receitas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.receitas ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--


