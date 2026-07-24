# Build stage - สำหรับ development และ testing
FROM node:20-alpine AS builder

# กำหนด Working Directory ภายใน Container
WORKDIR /app

# Copy ไฟล์ package.json และ package-lock.json เข้าไปก่อน
# เพื่อใช้ประโยชน์จาก Docker cache layer ทำให้ไม่ต้อง install dependencies ใหม่ทุกครั้งที่แก้โค้ด
COPY package*.json ./

# ติดตั้ง Dependencies (รวม dev dependencies สำหรับ testing)
RUN npm ci

# Copy โค้ดทั้งหมดในโปรเจกต์เข้าไปใน container
COPY . .

# Build Next.js application
RUN npm run build

# Production stage - สำหรับ production deployment
FROM node:20-alpine AS production

# กำหนด Working Directory ภายใน Container
WORKDIR /app

# Set production environment
ENV NODE_ENV=production

# Copy standalone application จาก builder (มี built-in server และ dependencies ที่จำเป็น)
COPY --from=builder /app/.next/standalone ./

# Copy static assets
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# กำหนด Port ที่ Container จะทำงาน
EXPOSE 3000

# คำสั่งสำหรับรัน Next.js standalone server
CMD ["node", "server.js"]