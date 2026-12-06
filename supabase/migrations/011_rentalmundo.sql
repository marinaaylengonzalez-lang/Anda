-- RentalMundo · Migración 011 · Cambio de nombre en los textos guardados en la base · v1.0
-- Solo cambia textos visibles. Los códigos internos (por ejemplo el origen 'anda' de las reservas) no se tocan.

update public.organizations set name = 'RentalMundo · Catálogo' where id = '00000000-0000-0000-0000-00000000a0da';

update public.establishments
set description = replace(description, 'ANDÁ', 'RentalMundo'),
    source = replace(source, 'ANDÁ', 'RentalMundo')
where description like '%ANDÁ%' or source like '%ANDÁ%';
