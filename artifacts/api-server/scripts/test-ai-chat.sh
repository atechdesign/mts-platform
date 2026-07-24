#!/bin/bash
# Test Phase 1: AI Chat endpoint with OpenRouter
# Usage: ./scripts/test-ai-chat.sh
# Prerequisites: API server must be running on port 5001 (run.sh)

set -e

API_URL="${API_URL:-http://localhost:5001}"
ENDPOINT="$API_URL/api/ai/chat"

echo "============================================"
echo "  MTS AI Chat — OpenRouter Test"
echo "============================================"
echo "Endpoint: $ENDPOINT"
echo ""

echo "Test 1 — Direct OpenRouter call (verify key works):"
echo "----------------------------------------------------"
curl -sS https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer ${AI_INTEGRATIONS_OPENAI_API_KEY:-$(grep AI_INTEGRATIONS_OPENAI_API_KEY .env | cut -d= -f2 | tr -d '"')}" \
  -H "Content-Type: application/json" \
  -H "HTTP-Referer: http://localhost:3000" \
  -H "X-Title: MTS Smart Assistant" \
  -d '{
    "model": "anthropic/claude-3.5-haiku",
    "messages": [
      {"role": "system", "content": "ທ່ານແມ່ນ MTS Smart Assistant ຕອບເປັນພາສາລາວ ສັ້ນ ກະທັດຮັດ"},
      {"role": "user", "content": "ສະບາຍດີ ທ່ານຊ່ວຍຫຍັງໄດ້ແນ່?"}
    ],
    "max_tokens": 200
  }' | head -c 2000
echo ""
echo ""

echo "Test 2 — MTS API /api/ai/chat (Lao role: company):"
echo "---------------------------------------------------"
curl -sS -N "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "ຂັ້ນຕອນການຍື່ນໃບຂໍໂຄຕ້າແມ່ນຫຍັງ?"}],
    "userRole": "company",
    "userName": "ບໍລິສັດ ABC",
    "currentPage": "/quota-management"
  }' | head -c 3000
echo ""
echo ""

echo "Test 3 — MTS API /api/ai/chat (DGM role):"
echo "------------------------------------------"
curl -sS -N "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "ສະຫຼຸບລົດທີ່ນ້ຳໜັກເກີນໃຫ້ຂ້ອຍ"}],
    "userRole": "DGM",
    "userName": "ເຈົ້າໜ້າທີ່ DGM",
    "currentPage": "/transport-manifest"
  }' | head -c 3000
echo ""
echo ""

echo "Test 4 — Function calling: revenue summary (tax officer):"
echo "----------------------------------------------------------"
curl -sS -N "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "ສະຫຼຸບລາຍຮັບລັດປີ 2025 ໃຫ້ຂ້ອຍແດ່"}],
    "userRole": "ສ່ວຍສາອາກອນ",
    "userName": "Tax Officer",
    "currentPage": "/tax-collection"
  }' | head -c 4000
echo ""
echo ""

echo "Test 5 — Function calling: quota summary (DGM)"
echo "-----------------------------------------------"
curl -sS -N "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "ສະຫຼຸບໂຄຕ້າທີ່ໃຊ້ໄປແລ້ວ ແລະ ຍັງເຫຼືອຂອງທຸກບໍລິສັດ"}],
    "userRole": "DGM",
    "userName": "DGM Officer",
    "currentPage": "/quota-management"
  }' | head -c 4000
echo ""
echo ""

echo "Test 6 — Function calling: manifest today (DGM)"
echo "------------------------------------------------"
curl -sS -N "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Manifest ມື້ນີ້ມີຈັກຄັນແລ້ວ?"}],
    "userRole": "DGM",
    "userName": "DGM Officer",
    "currentPage": "/transport-manifest"
  }' | head -c 4000
echo ""
echo ""

echo "Test 7 — Knowledge CRUD round-trip"
echo "-----------------------------------"
echo "GET list:"
curl -sS "$API_URL/api/ai-knowledge?status=published" | head -c 500
echo ""
echo "POST create:"
curl -sS "$API_URL/api/ai-knowledge" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test entry from script",
    "category": "other",
    "targetRole": "all",
    "content": "Test content",
    "status": "draft"
  }' | head -c 300
echo ""
echo ""

echo "Test 8 — Unanswered list (should auto-populate from chat)"
echo "----------------------------------------------------------"
curl -sS "$API_URL/api/ai-knowledge/unanswered/list" | head -c 800
echo ""
echo ""

echo "============================================"
echo "  Test complete."
echo "  ✅ If responses contain Lao text + numbers"
echo "     from your DB, Phase 1+2+3+5 all work."
echo "  ✅ Tests 4-6 should show LIVE data (not"
echo "     made-up numbers) — that means function"
echo "     calling is working."
echo "============================================"
