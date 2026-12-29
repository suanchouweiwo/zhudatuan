begin;
create function benefit.employee_announcements(mid text,sid text) returns jsonb
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'subject',n.title,'body',n.body) order by n.starts_at desc),'[]'::jsonb)
 from access.membership m join benefit.pilot_staff e on e.membership_id=m.id and e.departed_at is null
 join identity.session s on s.membership_id=m.id and s.id=sid and s.revoked_at is null and s.expires_at>now() and s.access_version=m.access_version
 join member.profile f on f.id=m.member_id and f.principal_id=s.principal_id and f.status='active'
 join identity.principal u on u.id=s.principal_id and u.status='active' and u.credential_version=s.credential_version
 join notification.announcement n on n.scope_id in (e.company,e.department,m.organization_id,'tenant-zhudatuan')
 and n.state='published' and n.starts_at<=now() and (n.ends_at is null or n.ends_at>now())
 and (n.audience->>'kind'='all' or n.audience->'members' ? m.member_id)
 where session_user='zhudatuanwebapi' and m.id=mid and m.status='active' and m.client='storefront' and m.organization_id='mall-zhudatuan'
$$;
revoke all on function benefit.employee_announcements(text,text) from public;
grant execute on function benefit.employee_announcements(text,text) to zhudatuanwebapi;
commit;
