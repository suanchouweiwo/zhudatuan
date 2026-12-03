-- PostgreSQL requires SELECT on the conflict key used by inventory movement inserts.
grant select (mall_id, stockitem_id, kind, reference_type, reference_id)
  on inventory.movement to zhudatuanpurchaseapi;
