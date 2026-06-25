# SRE Home Test Assignment

## Overview

This is a full-stack Dockerized application built for the SRE home test assignment. It demonstrates:

- **Authentication**: JWT-based login with tokens stored in MySQL
- **REST API**: Node.js + Express backend
- **Database**: MySQL with structured schema
- **Change Data Capture (CDC)**: MySQL binlog → Debezium → Kafka
- **Event Streaming**: Kafka broker for database change events
- **Real-time Processing**: Node.js consumer for CDC logs
- **Structured Logging**: log4js JSON logging for authentication and database changes
- **Containerization**: Complete Docker Compose setup

## Architecture

```
┌──────────────────┐
│ Client Browser   │ (HTML/JS)
└────────┬─────────┘
         │ HTTP
         ▼
┌──────────────────────────────────────┐
│ API Server (Node.js + Express)       │
│ - POST /login                        │
│ - GET /me                            │
│ - GET/POST/PUT/DELETE /items         │
└────────┬─────────────────────────────┘
         │ SQL
         ▼
┌──────────────────┐
│ MySQL Database   │
│ - users          │
│ - user_tokens    │
│ - items          │
└────────┬─────────┘
         │ binlog
         ▼
┌──────────────────┐
│ Debezium CDC     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Kafka Broker     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ CDC Consumer     │ (Node.js)
└──────────────────┘
```

## Quick Start

### First-time Setup

1. **Configure secrets** - Copy and update `.env` file

```bash
cp .env.example .env
```

Edit `.env` and change the default passwords and secrets:

```bash
MYSQL_ROOT_PASSWORD=your-secure-password
JWT_SECRET=your-jwt-secret-key
DB_PASSWORD=your-db-password
```

2. **Pre-pull Docker images** (optional, ensures first-run success)

```bash
./pull-images.sh
```

### Run Everything with Docker Compose

```bash
docker compose up -d --build
```

This starts:

- MySQL database
- Express API (port 4000)
- Nginx client (port 8081)
- Kafka + Zookeeper
- Debezium Connect (port 8083)
- CDC Consumer

### Access the Application

**Frontend**: [http://localhost:8081](http://localhost:8081)

**API Health**:

```bash
curl http://localhost:4000/health
```

**Note:** If accessing from a different machine, replace `localhost` with the server's IP address:

- Frontend: `http://<server-ip>:8081`
- API: `http://<server-ip>:4000`

Example: `http://192.168.1.100:8081`

## Services

| Service    | Purpose         | Port | Internal |
| ---------- | --------------- | ---- | -------- |
| nginx      | Frontend        | 8081 | No       |
| api        | Express API     | 4000 | No       |
| mysql      | Database        | 3306 | Yes      |
| kafka      | Message Broker  | 9092 | Yes      |
| zookeeper  | Kafka Coord     | 2181 | Yes      |
| debezium   | CDC Connector   | 8083 | Yes      |
| consumer   | Kafka Consumer  | -    | Yes      |

## API Endpoints

### Login

```bash
curl -X POST http://localhost:4000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}'
```

**Returns:**

```json
{
  "message": "Login successful",
  "token": "eyJhbGc...",
  "user": { "id": 1, "email": "admin@example.com" }
}
```

### Get Current User

```bash
TOKEN=<token>

curl http://localhost:4000/me \
  -H "Authorization: Bearer $TOKEN"
```

### Create Item

```bash
curl -X POST http://localhost:4000/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name":"item name","status":"pending"}'
```

### Get Items

```bash
curl http://localhost:4000/items \
  -H "Authorization: Bearer $TOKEN"
```

### Update Item

```bash
curl -X PUT http://localhost:4000/items/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name":"updated","status":"done"}'
```

### Delete Item

```bash
curl -X DELETE http://localhost:4000/items/1 \
  -H "Authorization: Bearer $TOKEN"
```

## Authentication

- **Type**: JWT
- **Storage**: MySQL `user_tokens` table
- **Expiry**: 24 hours
- **Header**: `Authorization: Bearer <token>`

### Default User

```text
Email:    admin@example.com
Password: admin123
```

## Change Data Capture (CDC)

MySQL binlog captures all changes:

```sql
--server-id=1
--log-bin=mysql-bin
--binlog-format=ROW
--binlog-row-image=FULL
```

### How It Works

1. **MySQL**: Writes changes to binlog
2. **Debezium**: Reads binlog and publishes to Kafka
3. **Kafka**: Stores CDC events
4. **Consumer**: Listens and logs events

### Kafka Topics

Main topic: `sre_mysql.appdb.items`

Pattern: `{database}.{schema}.{table}`

### Check Debezium

```bash
# List connectors
curl http://localhost:8083/connectors

# Check status
curl http://localhost:8083/connectors/mysql-connector/status

# List Kafka topics
docker exec -it sre-kafka kafka-topics \
  --bootstrap-server kafka:29092 \
  --list
```

## CDC Consumer Logs

View real-time database changes:

```bash
docker logs -f sre-consumer
```

Example log:
```json
{
  "timestamp": "2026-06-25T15:33:09.443Z",
  "source": "cdc",
  "table": "items",
  "topic": "sre_mysql.appdb.items",
  "operation": "insert",
  "op_code": "c",
  "after": {
    "id": 1,
    "name": "test item",
    "status": "pending"
  }
}
```

**Operations:**
- `c` = insert
- `u` = update
- `d` = delete
- `r` = snapshot

## Login Logging

View authentication logs:

```bash
docker logs -f sre-api
```

Example:
```json
{
  "timestamp": "2026-06-25T15:30:00.000Z",
  "userId": 1,
  "email": "admin@example.com",
  "action": "login_success",
  "ip": "172.17.0.1"
}
```

## Useful Commands

### View Logs
```bash
docker logs -f sre-api       # API logs
docker logs -f sre-consumer  # Consumer logs
docker logs -f sre-mysql     # MySQL logs
```

### Access MySQL
```bash
docker exec -it sre-mysql mysql -uroot -ppassword appdb

SELECT * FROM items;
SELECT * FROM user_tokens LIMIT 1;
```

### Stop Environment
```bash
docker compose down
```

### Reset Database
```bash
docker compose down -v
docker compose up -d --build
```

### Read Kafka Messages
```bash
docker exec -it sre-kafka kafka-console-consumer \
  --bootstrap-server kafka:29092 \
  --topic sre_mysql.appdb.items \
  --from-beginning
```

## Project Structure

```text
sre-home-test/
├── api/
│   ├── src/
│   │   ├── server.js        # Express setup
│   │   ├── auth.js          # JWT & login logic
│   │   ├── db.js            # MySQL connection
│   │   └── logger.js        # log4js config
│   ├── main-app-layout.js   # App init
│   ├── package.json
│   └── Dockerfile
├── client/
│   ├── index.html           # Frontend form
│   ├── app.js               # Frontend logic
│   └── Dockerfile
├── consumer/
│   ├── consumer.js          # Kafka consumer
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## Database Schema

### users
```sql
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL
);
```

### user_tokens
```sql
CREATE TABLE user_tokens (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  token TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

### items
```sql
CREATE TABLE items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## Security Configuration

### Environment Variables and Secrets

All sensitive configuration is stored in `.env` file (excluded from git):

- `MYSQL_ROOT_PASSWORD` - Database root password
- `JWT_SECRET` - JWT signing secret
- `DB_PASSWORD` - Application database password

**Never commit `.env` file to git.** Use `.env.example` as a template:

```bash
cp .env.example .env
# Then edit .env with your secure values
```

The `.env` file is automatically excluded via `.gitignore`.

## Security Notes

⚠️ **This is a test assignment only**

Current implementation:

- Passwords stored as plain text
- JWT secret hardcoded
- No input validation
- No rate limiting

For production, add:

- bcrypt password hashing
- Environment variable secrets
- HTTPS/TLS
- Rate limiting
- Input validation
- CORS policies

## Technologies

- **Backend**: Node.js, Express.js
- **Frontend**: Vanilla JavaScript
- **Database**: MySQL
- **CDC**: Debezium
- **Streaming**: Apache Kafka
- **Logging**: log4js
- **Containers**: Docker, Docker Compose
- **Auth**: JWT

## Troubleshooting

### Port Already in Use
Edit `docker-compose.yml` ports section

### Debezium Not Working
```bash
docker logs sre-debezium
docker logs sre-mysql
```

### Consumer Not Receiving Messages
```bash
docker logs sre-kafka
docker exec -it sre-kafka kafka-topics \
  --bootstrap-server kafka:29092 \
  --describe \
  --topic sre_mysql.appdb.items
```

### Database Connection Error
```bash
docker exec sre-mysql mysql -uroot -ppassword -e "SELECT 1"
```

## Author

SRE Home Test Assignment - June 2026

## License

ISC
