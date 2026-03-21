#!/bin/bash
#
# Setup Berlin Streams in civikitchen Docker for visual testing.
#
# Usage: bash scripts/setup-docker.sh
#
# Prerequisites: civikitchen Docker running (cd ../civikitchen && docker compose up -d)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_DIR="$(dirname "$SCRIPT_DIR")"
KITCHEN_DIR="$(dirname "$EXT_DIR")/civikitchen"

echo "=== Berlin Streams Docker Setup ==="
echo "Extension: $EXT_DIR"
echo "Kitchen:   $KITCHEN_DIR"
echo ""

# Check Docker is running
if ! docker compose -f "$KITCHEN_DIR/docker-compose.yml" ps --services --filter "status=running" | grep -q civicrm; then
  echo "❌ civikitchen is not running. Start with:"
  echo "   cd $KITCHEN_DIR && docker compose up -d"
  exit 1
fi

echo "✓ Docker is running"

# Wait for CiviCRM to be ready
echo "Waiting for CiviCRM..."
for i in $(seq 1 30); do
  if docker compose -f "$KITCHEN_DIR/docker-compose.yml" exec -T civicrm bash -c "cd /home/buildkit/buildkit/build/site/web && cv api4 Extension.get +s key +w key=riverlea 2>/dev/null" | grep -q riverlea; then
    echo "✓ CiviCRM ready"
    break
  fi
  echo "  Attempt $i/30..."
  sleep 5
done

# Copy extension into container (symlink doesn't work across Docker volumes)
echo ""
echo "Copying berlinstreams into container..."
docker compose -f "$KITCHEN_DIR/docker-compose.yml" exec -T civicrm bash -c "mkdir -p /home/buildkit/buildkit/build/site/web/ext/berlinstreams"
docker compose -f "$KITCHEN_DIR/docker-compose.yml" cp "$EXT_DIR/info.xml" civicrm:/home/buildkit/buildkit/build/site/web/ext/berlinstreams/
docker compose -f "$KITCHEN_DIR/docker-compose.yml" cp "$EXT_DIR/berlinstreams.php" civicrm:/home/buildkit/buildkit/build/site/web/ext/berlinstreams/
docker compose -f "$KITCHEN_DIR/docker-compose.yml" cp "$EXT_DIR/berlinstreams.civix.php" civicrm:/home/buildkit/buildkit/build/site/web/ext/berlinstreams/
docker compose -f "$KITCHEN_DIR/docker-compose.yml" cp "$EXT_DIR/managed/" civicrm:/home/buildkit/buildkit/build/site/web/ext/berlinstreams/
docker compose -f "$KITCHEN_DIR/docker-compose.yml" cp "$EXT_DIR/streams/" civicrm:/home/buildkit/buildkit/build/site/web/ext/berlinstreams/
echo "✓ Extension files copied"

# Enable the extension
echo ""
echo "Enabling berlinstreams..."
docker compose -f "$KITCHEN_DIR/docker-compose.yml" exec -T civicrm bash -c \
  "cd /home/buildkit/buildkit/build/site/web && cv ext:enable berlinstreams 2>&1" || true
echo "✓ Extension enabled"

# Verify streams are registered
echo ""
echo "Checking streams..."
docker compose -f "$KITCHEN_DIR/docker-compose.yml" exec -T civicrm bash -c \
  "cd /home/buildkit/buildkit/build/site/web && cv api4 RiverleaStream.get +s name,label +w 'extension=berlinstreams' 2>&1"

# Flush cache
docker compose -f "$KITCHEN_DIR/docker-compose.yml" exec -T civicrm bash -c \
  "cd /home/buildkit/buildkit/build/site/web && cv flush 2>&1" > /dev/null

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Run visual tests:"
echo "  cd $EXT_DIR && npm run screenshots"
echo ""
echo "Or manually browse:"
echo "  http://localhost:8080/civicrm/admin/setting/preferences/display?reset=1"
