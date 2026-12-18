-- Standard PostgreSQL Schema Migration for Aavanam Spring Boot Backend
create table if not exists family_accounts (
    uid varchar(128) primary key,
    family_name varchar(80) not null,
    email varchar(160) not null,
    created_at timestamp with time zone not null default current_timestamp
);

create table if not exists family_members (
    id varchar(128) primary key,
    owner_id varchar(128) not null references family_accounts(uid) on delete cascade,
    name varchar(80) not null,
    relation varchar(32) not null,
    date_of_birth varchar(20),
    phone varchar(32),
    avatar_url varchar(256),
    created_at timestamp with time zone not null default current_timestamp
);

create index if not exists idx_members_owner on family_members (owner_id);

create table if not exists vault_documents (
    id varchar(128) primary key,
    owner_id varchar(128) not null references family_accounts(uid) on delete cascade,
    member_id varchar(128) not null references family_members(id) on delete cascade,
    name varchar(120) not null,
    category varchar(60) not null,
    description varchar(500) not null default '',
    file_name varchar(180) not null,
    file_type varchar(12) not null,
    mime_type varchar(80) not null,
    file_size_bytes bigint not null check (file_size_bytes >= 0 and file_size_bytes <= 15728640),
    document_number varchar(64),
    storage_path varchar(256),
    is_sample boolean not null default false,
    uploaded_at timestamp with time zone not null default current_timestamp
);

create index if not exists idx_docs_owner on vault_documents (owner_id);
create index if not exists idx_docs_member on vault_documents (member_id);
