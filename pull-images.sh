#!/bin/bash
set -e

echo "Pre-pulling Docker images..."
docker pull mysql:8.0
docker pull nginx:alpine
docker pull node:18-alpine
docker pull confluentinc/cp-zookeeper:7.6.1
docker pull confluentinc/cp-kafka:7.6.1
docker pull debezium/connect:2.6
docker pull curlimages/curl:8.8.0

echo "✅ All images pulled successfully!"
