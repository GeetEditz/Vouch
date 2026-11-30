-- Every half hour, so each user is planned at 08:30 in their own timezone (including
-- half-hour offsets). Does nothing until the Vault secrets are set.
select cron.schedule('autopilot-plan', '0,30 * * * *', $$select private.invoke_function('autopilot-plan')$$);
