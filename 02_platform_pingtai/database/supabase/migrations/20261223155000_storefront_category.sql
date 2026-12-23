begin;
create function catalog.storefront_category(p_listing text)
returns text language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select case c.name
    when '食品饮料' then 'food' when '家用电器' then 'appliance'
    when '数码办公' then 'digital' when '家居日用' then 'home'
    when '个护清洁' then 'personal' when '电影娱乐' then 'movie'
    when '虚拟卡券' then 'virtual-card' when '生活服务' then 'life'
    when '企业福利专区' then case when l.title ~ '电影|影票' then 'movie'
      when l.title ~ '卡券|礼卡|电子卡|兑换券|购物卡' then 'virtual-card' end
  end
  from catalog.listing l join catalog.sku s on s.id=l.sku_id
  join catalog.product p on p.id=s.product_id join catalog.category c on c.id=p.category_id
  where l.id=p_listing and l.status='published' and p.status='active' and s.status='active'
    and (l.effective_at is null or l.effective_at<=now()) and (l.expires_at is null or l.expires_at>now())
$$;
revoke all on function catalog.storefront_category(text) from public;
grant execute on function catalog.storefront_category(text) to zhudatuanwebapi;
commit;
