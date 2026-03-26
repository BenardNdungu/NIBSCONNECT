#!/bin/bash

echo "Setting up NIBS Connect Database..."

# Load environment variables
source ../.env

# Create database and run schema
mysql -h $DB_HOST -u $DB_USER -p$DB_PASSWORD << EOF
DROP DATABASE IF EXISTS $DB_NAME;
CREATE DATABASE $DB_NAME;
USE $DB_NAME;
SOURCE schema.sql;
EOF

echo "Database setup complete!"