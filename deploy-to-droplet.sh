#!/bin/bash

# MetricOS Deployment Script for Digital Ocean
# Run this script on your droplet: bash deploy-to-droplet.sh

set -e

echo "🚀 Starting MetricOS deployment on Digital Ocean..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if running as root
if [ "$EUID" -eq 0 ]; then
    print_warning "Running as root. Will create metricsops user."
    CREATE_USER=true
else
    CREATE_USER=false
fi

# Update system packages
print_status "Updating system packages..."
apt update && apt upgrade -y

# Install essential packages
print_status "Installing essential packages..."
apt install -y curl wget git nano htop ufw fail2ban

# Install Docker
print_status "Installing Docker..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    rm get-docker.sh
    print_status "Docker installed successfully"
else
    print_status "Docker already installed"
fi

# Install Docker Compose
print_status "Installing Docker Compose..."
if ! command -v docker-compose &> /dev/null; then
    apt install -y docker-compose
    print_status "Docker Compose installed successfully"
else
    print_status "Docker Compose already installed"
fi

# Create metricsops user if running as root
if [ "$CREATE_USER" = true ]; then
    print_status "Creating metricsops user..."
    if ! id "metricsops" &>/dev/null; then
        adduser --disabled-password --gecos "" metricsops
        usermod -aG sudo metricsops
        usermod -aG docker metricsops
        
        # Copy SSH keys to new user
        mkdir -p /home/metricsops/.ssh
        cp /root/.ssh/authorized_keys /home/metricsops/.ssh/
        chown -R metricsops:metricsops /home/metricsops/.ssh
        chmod 700 /home/metricsops/.ssh
        chmod 600 /home/metricsops/.ssh/authorized_keys
        
        print_status "User metricsops created successfully"
    else
        print_status "User metricsops already exists"
    fi
fi

# Configure firewall
print_status "Configuring firewall..."
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3001/tcp  # For direct API access during setup
ufw --force enable

# Configure fail2ban
print_status "Configuri