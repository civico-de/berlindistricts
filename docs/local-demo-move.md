# Move the local Standalone demo

CiviKitchen uses the Compose project name for the proxy hostname and the volume names. Moving the existing Berlin Streams demo to Berlin Districts requires its MariaDB data, its private files (including site keys) and its public files. The screenshot catalog lives in the extension checkout and both projects mount that checkout at `ext/berlindistricts`.

This procedure assumes the source demo already runs the combined Berlin Districts extension. On the source, run `cv ext:list -L "/^berlin/"` and confirm only `berlindistricts` is installed. If either legacy extension is installed, complete the [extension and sidebar migration](migration.md) first, including its backup and verification steps. Keep the same extension checkout mounted throughout the hostname move and rollback.

Run the commands from the extension root in Bash. Keep the original containers and volumes until the new demo has been accepted.

1. Confirm the source runs Standalone 6.20 and the new project has no containers or volumes. Compare the source app and database image IDs to their local Compose tags. A cold database copy requires the same MariaDB image. Record the active themes, account appearance, record counts and enabled extensions for verification.
2. Create the target containers with the local images. Leave the target app stopped so its installer cannot initialize the database. Stop the original application and mail sink, then shut MariaDB down cleanly.

   ```bash
   set -euo pipefail
   old=berlinstreams
   new=berlindistricts
   if docker ps -aq --filter "label=com.docker.compose.project=$new" | grep -q . ||
      docker volume ls --format '{{.Name}}' | grep -q "^${new}_"; then
     echo "Target project already exists" >&2
     exit 1
   fi
   image=$(docker inspect -f '{{.Image}}' "$old-app-1")
   docker compose -p "$new" create --pull never --no-build db app maildev
   test "$image" = "$(docker inspect -f '{{.Image}}' "$new-app-1")"
   test "$(docker inspect -f '{{.Image}}' "$old-db-1")" = "$(docker inspect -f '{{.Image}}' "$new-db-1")"
   docker stop "$old-app-1" "$old-maildev-1"
   docker stop -t 90 "$old-db-1"
   test "$(docker inspect -f '{{.State.ExitCode}}' "$old-db-1")" = 0
   ```

3. Copy the stopped database volume and application trees. Docker pipes the private files directly between containers. Verify file contents and ownership while both databases are stopped.

   ```bash
   docker run --rm --pull never --user 0:0 --entrypoint sh \
     -v "${old}_db-data:/source:ro" -v "${new}_db-data:/target" "$image" \
     -ec 'test -z "$(ls -A /target)"; cp -a /source/. /target/; diff --no-dereference -qr /source /target'
   for tree in private public; do
     docker cp -a "$old-app-1:/var/www/html/$tree/." - |
       docker run --rm -i --pull never --user 0:0 --entrypoint tar -v "${new}_app-$tree:/data" \
         "$image" --numeric-owner -xpf - -C /data
     docker cp -a "$old-app-1:/var/www/html/$tree/." - |
       docker run --rm -i --pull never --user 0:0 --entrypoint tar -v "${new}_app-$tree:/data:ro" \
         "$image" --numeric-owner -C /data -df -
   done
   ```

4. Update the old origin in the copied settings file and the generated CKEditor configuration. Keep the installation keys, provision markers and database connection intact. Start the new project, flush CiviCRM's generated caches and verify that `CRM_Utils_System::baseURL()` returns the new origin.

   ```bash
   docker run --rm --pull never --user 0:0 --entrypoint sh \
     -v "${new}_app-private:/private" -v "${new}_app-public:/public" "$image" \
     -ec 'grep -qF http://berlinstreams.localhost /private/civicrm.settings.php
          for file in /private/civicrm.settings.php /public/persist/crm-ckeditor-default.js; do
            if [ -f "$file" ]; then
              sed -i "s|http://berlinstreams\\.localhost|http://berlindistricts.localhost|g" "$file"
            fi
          done
          php -l /private/civicrm.settings.php'
   docker compose -p "$new" up -d --no-recreate --pull never --wait
   docker compose -p "$new" exec -T app cv flush
   docker compose -p "$new" exec -T app cv ev 'echo CRM_Utils_System::baseURL(), PHP_EOL;'
   ```

5. Compare the saved counts, themes and appearance. Sign in at `http://berlindistricts.localhost/civicrm/login`, open the dashboard and check `/ext/berlindistricts/screenshots/index.html`. The two projects have independent writable volumes.

To roll back before accepting new writes, stop the new project with `docker compose -p berlindistricts stop`. Start the existing source containers with `docker start berlinstreams-db-1`, wait for its health check, then run `docker start berlinstreams-maildev-1 berlinstreams-app-1`. The old URL serves the saved cutover state. After new writes, transfer those changes before switching users back.
