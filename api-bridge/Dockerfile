FROM node:18-alpine

# Create app directory
WORKDIR /app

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
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node src/healthcheck.js

# Start the application
CMD ["npm", "start"]