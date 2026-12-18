-- Schedule hourly check for 48-hour pre-billing trial reminders via pg_cron + pg_net
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Replace <PROJECT_REF> and <CRON_SECRET> during deployment (see README.md)
select
  cron.schedule(
    'trove-prebilling-reminder-hourly',
    '0 * * * *',
    $$
    select net.http_post(
      url := current_setting('app.supabase_functions_url', true) || '/send-prebilling-reminder',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.cron_secret', true)
      ),
      body := '{}'::jsonb
    );
    $$
  );
