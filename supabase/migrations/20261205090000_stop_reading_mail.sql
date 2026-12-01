-- Vouch no longer reads mail. The schedules stop; recorded data is kept.
select cron.unschedule(jobname) from cron.job where jobname in ('sync-inbox', 'remind-todos');
