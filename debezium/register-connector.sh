#!/bin/sh

echo "Waiting for Debezium Connect REST API..."

until curl -fsS http://debezium:8083/connectors > /dev/null 2>&1; do
  echo "Debezium Connect is not ready yet..."
  sleep 5
done

echo "Debezium Connect is ready."
echo "Registering MySQL connector..."

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST http://debezium:8083/connectors \
  -H "Content-Type: application/json" \
  --data @/connector.json)

BODY=$(echo "$RESPONSE" | sed '$d')
STATUS=$(echo "$RESPONSE" | tail -n1)

echo "$BODY"
echo "HTTP status: $STATUS"

if [ "$STATUS" = "201" ] || [ "$STATUS" = "200" ] || [ "$STATUS" = "409" ]; then
  echo "Connector registration finished."
  exit 0
else
  echo "Connector registration failed."
  exit 1
fi