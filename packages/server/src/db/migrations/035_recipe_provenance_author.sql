-- Source author name on the provenance record (#900): a URL import
-- captures the schema.org `author` name the source stated, so the
-- recipe can credit "by Julia" alongside its source link. Nullable:
-- only imports whose source named an author carry one; every other
-- provenance (and every legacy row) stays null, which reads as
-- "no author recorded".

alter table recipes
  add column if not exists provenance_author text;
