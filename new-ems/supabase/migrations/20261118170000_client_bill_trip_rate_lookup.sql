create or replace function public.preview_transport_client_bill_trips(p_division_id uuid, p_transport_client_id uuid)
returns table (
  trip_id uuid,
  trip_no text,
  trip_date date,
  quantity_mt numeric,
  client_rate_per_mt numeric,
  client_gross_amount numeric,
  support_deduction_amount numeric,
  client_net_receivable numeric,
  transporter_rate_per_mt numeric,
  transporter_gross_payable numeric,
  transporter_net_payable numeric
)
language sql stable security invoker
as $$
  with priced as (
    select t.id, t.trip_no, t.trip_date, coalesce(t.quantity_mt, 0) as qty,
           coalesce(t.client_rate_per_mt, r.client_rate_per_mt, r.rate_per_mt) as client_rate,
           coalesce(t.transporter_rate_per_mt, r.transporter_rate_per_mt, r.rate_per_mt) as transporter_rate,
           coalesce((
             select round(sum(e.amount), 2) from public.transport_trip_expenses e
             where e.trip_id = t.id and e.deleted_at is null and coalesce(e.is_active, true)
           ), 0) as deduction
    from public.transport_trips t
    left join public.transport_rate_master r on r.id = (
      select m.id from public.transport_rate_master m
      where (t.client_rate_per_mt is null or t.transporter_rate_per_mt is null)
        and m.division_id = t.division_id and m.transport_client_id = t.transport_client_id
        and m.transport_transporter_id = t.transport_transporter_id
        and m.route_id = t.route_id and m.transport_commodity_id = t.transport_commodity_id
        and m.deleted_at is null and m.is_active
        and m.effective_from <= t.trip_date and (m.effective_to is null or m.effective_to >= t.trip_date)
        and m.truck_owner_id is null and (m.truck_id is null or m.truck_id = t.truck_id)
      order by (m.truck_id is not null) desc, m.effective_from desc, m.id
      limit 1
    )
    where t.deleted_at is null and t.division_id = p_division_id and t.transport_client_id = p_transport_client_id
      and t.status in ('completed', 'financial_review')
      and not exists (
        select 1 from public.transport_client_bill_trips bt
        join public.transport_client_bills b on b.id = bt.bill_id
        where bt.trip_id = t.id and bt.deleted_at is null and b.deleted_at is null and b.status <> 'cancelled'
      )
  )
  select id, trip_no, trip_date, round(qty, 3), round(client_rate, 3),
         round(qty * client_rate, 2), deduction, round(qty * client_rate - deduction, 2),
         round(transporter_rate, 3), round(qty * transporter_rate, 2), round(qty * transporter_rate - deduction, 2)
  from priced order by trip_date, trip_no;
$$;

revoke all on function public.preview_transport_client_bill_trips(uuid, uuid) from public, anon;
grant execute on function public.preview_transport_client_bill_trips(uuid, uuid) to authenticated, service_role;

-- Bill creation checks all requested IDs against this priced subset.
create or replace function public.list_transport_client_billable_trips(p_division_id uuid, p_transport_client_id uuid)
returns table (
  trip_id uuid,
  trip_no text,
  trip_date date,
  quantity_mt numeric,
  client_rate_per_mt numeric,
  client_gross_amount numeric,
  support_deduction_amount numeric,
  client_net_receivable numeric,
  transporter_rate_per_mt numeric,
  transporter_gross_payable numeric,
  transporter_net_payable numeric
)
language sql stable security invoker
as $$
  select p.* from public.preview_transport_client_bill_trips(p_division_id, p_transport_client_id) p
  where p.client_rate_per_mt is not null and p.transporter_rate_per_mt is not null
  order by p.trip_date, p.trip_no;
$$;

