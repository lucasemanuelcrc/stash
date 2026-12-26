-- o Cofre passa a aceitar arquivos .zip e .rar; o limite de 10 MB continua
update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/zip', 'application/vnd.rar']
where id = 'stash-cofre';
