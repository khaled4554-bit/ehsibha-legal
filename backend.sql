-- احسبها: إعداد Supabase. شغّل هذا الملف مرة وحدة في SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  avatar_emoji text check (char_length(avatar_emoji) <= 8),
  avatar_bg text check (avatar_bg ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz default now()
);
create table if not exists public.shared_tables (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  creator text check (char_length(creator) <= 60),
  video_url text check (video_url is null or video_url ~* '^https?://'),
  cols jsonb not null, rows jsonb not null,
  is_public boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.reports (
  id bigserial primary key,
  table_id uuid not null references public.shared_tables(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  reason text, created_at timestamptz default now(),
  unique (table_id, reporter)
);
create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  primary key (blocker, blocked)
);
alter table public.profiles enable row level security;
alter table public.shared_tables enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

create policy "profiles read" on public.profiles for select using (true);
create policy "profiles write own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles update own" on public.profiles for update using (auth.uid() = id);
create policy "tables read public" on public.shared_tables for select using ((is_public and not hidden) or auth.uid() = owner);
create policy "tables insert own" on public.shared_tables for insert with check (auth.uid() = owner);
create policy "tables delete own" on public.shared_tables for delete using (auth.uid() = owner);
create policy "reports insert" on public.reports for insert with check (auth.uid() = reporter);
create policy "blocks own" on public.blocks for all using (auth.uid() = blocker) with check (auth.uid() = blocker);
-- ربط shared_tables.owner بـ profiles ليظهر اسم الناشر
alter table public.shared_tables add constraint shared_tables_owner_profile foreign key (owner) references public.profiles(id) on delete cascade not valid;

-- إخفاء تلقائي بعد 3 بلاغات (يراجعها المشرف يدوياً)
create or replace function public.auto_hide() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports where table_id = new.table_id) >= 3 then
    update public.shared_tables set hidden = true where id = new.table_id;
  end if;
  return new;
end $$;
create trigger reports_auto_hide after insert on public.reports for each row execute function public.auto_hide();

-- حذف الحساب نهائياً (مطلوب من آبل)
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- إنشاء ملف شخصي تلقائياً عند أول دخول
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- وصفات المجتمع
create table if not exists public.shared_recipes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  creator text check (char_length(creator) <= 60),
  video_url text check (video_url is null or video_url ~* '^https?://'),
  time_min int, servings int, k numeric, p numeric, c numeric, f numeric,
  ing jsonb not null default '[]', steps jsonb not null default '[]',
  hidden boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.recipe_reports (
  id bigserial primary key,
  recipe_id uuid not null references public.shared_recipes(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  reason text, created_at timestamptz default now(),
  unique (recipe_id, reporter)
);
alter table public.shared_recipes enable row level security;
alter table public.recipe_reports enable row level security;
create policy "recipes read" on public.shared_recipes for select using (not hidden or auth.uid() = owner);
create policy "recipes insert own" on public.shared_recipes for insert with check (auth.uid() = owner);
create policy "recipes delete own" on public.shared_recipes for delete using (auth.uid() = owner);
create policy "recipe reports insert" on public.recipe_reports for insert with check (auth.uid() = reporter);
create or replace function public.auto_hide_recipe() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.recipe_reports where recipe_id = new.recipe_id) >= 3 then
    update public.shared_recipes set hidden = true where id = new.recipe_id;
  end if;
  return new;
end $$;
create trigger recipe_reports_auto_hide after insert on public.recipe_reports for each row execute function public.auto_hide_recipe();


-- ====== إضافات: تصنيف الوصفات + عدد الحفظ + الملاحظات ======
alter table public.shared_recipes add column if not exists category text check (category is null or char_length(category) <= 30);
alter table public.shared_recipes add column if not exists saves int not null default 0;

create or replace function public.bump_recipe_saves(rid uuid) returns void language sql security definer set search_path = public as $$
  update public.shared_recipes set saves = saves + 1 where id = rid and not hidden;
$$;
revoke all on function public.bump_recipe_saves(uuid) from public, anon;
grant execute on function public.bump_recipe_saves(uuid) to authenticated;

create table if not exists public.feedback (
  id bigserial primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bug','idea','general')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz default now()
);
alter table public.feedback enable row level security;
create policy "feedback insert own" on public.feedback for insert with check (auth.uid() = owner);
-- تقرأ الملاحظات من لوحة Supabase (Table editor). ما فيه سياسة قراءة للمستخدمين عمداً.


-- ====== مجتمع التمارين والوجبات ======
create table if not exists public.shared_items (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('workout','meal')),
  title text not null check (char_length(title) between 1 and 80),
  payload jsonb not null,
  saves int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.item_reports (
  id bigserial primary key,
  item_id uuid not null references public.shared_items(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  reason text, created_at timestamptz default now(),
  unique (item_id, reporter)
);
alter table public.shared_items enable row level security;
alter table public.item_reports enable row level security;
create policy "items read" on public.shared_items for select using (not hidden or auth.uid() = owner);
create policy "items insert own" on public.shared_items for insert with check (auth.uid() = owner);
create policy "items delete own" on public.shared_items for delete using (auth.uid() = owner);
create policy "item reports insert" on public.item_reports for insert with check (auth.uid() = reporter);
create or replace function public.auto_hide_item() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.item_reports where item_id = new.item_id) >= 3 then
    update public.shared_items set hidden = true where id = new.item_id;
  end if;
  return new;
end $$;
create trigger item_reports_auto_hide after insert on public.item_reports for each row execute function public.auto_hide_item();
create or replace function public.bump_item_saves(rid uuid) returns void language sql security definer set search_path = public as $$
  update public.shared_items set saves = saves + 1 where id = rid and not hidden;
$$;
revoke all on function public.bump_item_saves(uuid) from public, anon;
grant execute on function public.bump_item_saves(uuid) to authenticated;
