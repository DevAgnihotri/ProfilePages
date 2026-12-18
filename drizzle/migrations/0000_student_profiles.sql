create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

-- First account to sign up becomes admin
create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_role after insert on auth.users
for each row execute function public.handle_new_user_role();

create table public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.student_profiles to anon, authenticated;
grant insert, update, delete on public.student_profiles to authenticated;
grant all on public.student_profiles to service_role;
alter table public.student_profiles enable row level security;
create policy "Anyone can view profiles" on public.student_profiles for select to anon, authenticated using (true);
create policy "Admins insert profiles" on public.student_profiles for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update profiles" on public.student_profiles for update to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete profiles" on public.student_profiles for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end $$;
create trigger student_profiles_touch before update on public.student_profiles
for each row execute function public.touch_updated_at();

insert into public.student_profiles (slug, data) values ('sample-student', '{
  "name": "[Student Name]",
  "role": "[student / developer / AI engineer]",
  "shortIntroduction": "[Student Name] is a [student / developer / AI engineer] interested in [primary areas]. Currently building and learning through real-world projects in [areas].",
  "profileImage": "",
  "about": "[Short paragraph about education]. [What problems you enjoy solving]. [What you are learning right now]. [Relevant experience]. [What you want to do next].",
  "contactLinks": [
    {"label":"LinkedIn","href":"https://linkedin.com/in/[username]","kind":"linkedin"},
    {"label":"GitHub","href":"https://github.com/[username]","kind":"github"},
    {"label":"Email","href":"mailto:[email@example.com]","kind":"email"},
    {"label":"Portfolio","href":"https://[portfolio-url]","kind":"portfolio"}
  ],
  "skills": [
    {"name":"Programming","items":["Python","JavaScript","TypeScript","Java"]},
    {"name":"Frameworks & Tools","items":["React","FastAPI","Git","Docker"]},
    {"name":"AI / Agentic AI","items":["LLMs","RAG","Multi-Agent Systems","Prompt Engineering"]},
    {"name":"Cloud & Data","items":["Google Cloud","Databases","APIs","Data Pipelines"]}
  ],
  "projects": [
    {"name":"[Project Name]","category":"AI / Agentic AI","description":"[Problem, what it does, why it matters.]","role":"Architecture · Agent Design","technologies":["Python","[LLM]","[Cloud]"],"features":["[Feature one]","[Feature two]","[Feature three]"],"image":"","shortVideo":"","detailedVideo":"","projectLink":"#"},
    {"name":"[Project Name]","category":"Full-Stack / Search","description":"[Problem, what it does, why it matters.]","role":"Frontend · Retrieval","technologies":["TypeScript","React","FastAPI"],"features":["[Feature one]","[Feature two]"],"image":"","shortVideo":"","detailedVideo":"","projectLink":"#"}
  ],
  "education": [{"degree":"[Degree / Course]","institution":"[University Name]","years":"[2024 – 2028]","details":"[Relevant coursework]"}],
  "experience": [{"organization":"[Organization]","role":"[Role]","duration":"[Month Year – Month Year]","description":"[Summary]","responsibilities":["[Responsibility one]","[Responsibility two]"]}],
  "achievements": [{"title":"[Achievement]","organization":"[Organization]","year":"[Year]","description":"[Short context]"}],
  "learningInterests": ["Agentic AI","Cloud Architecture","Multi-Agent Systems","AI Evaluation"],
  "resume": {"url":"#","downloadUrl":"#"}
}'::jsonb);