FROM node:18-alpine

# Create app directory
WORKDIR /app

# Install system dependencies
RUN apk add --no-cache \
    curl \
    openvpn \
    iptables

# Install app dependencies
COPY package*.json ./
RUN npm ci --only=production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S apibridge -u 1001

# Copy app source
COPY --chown=apibridge:nodejs . .

# Create logs directory
RUN mkdir -p logs && chown -R apibridge:nodejs logs

# Switch to non-root user
USER apibridge

# Expose port
EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:4000/health || exit 1

# Start the application
CMD ["npm", "start"]