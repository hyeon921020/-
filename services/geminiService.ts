import { GoogleGenAI } from "@google/genai";
import { OrderRequest, CATEGORY_LABELS } from "../types";

const getClient = () => {
  // Ideally this is checked at app startup, but safe checking here prevents crashes if env is missing
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("Gemini API Key is missing. AI features will be disabled.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateOrderAnalysis = async (orders: OrderRequest[]): Promise<string> => {
  const ai = getClient();
  if (!ai) {
    return "API 키가 설정되지 않았습니다. AI 분석을 사용할 수 없습니다.";
  }

  // Filter only approved or pending orders for analysis
  const activeOrders = orders.filter(o => 
    o.status === 'PENDING' || o.status === 'APPROVED'
  );

  if (activeOrders.length === 0) {
    return "분석할 주문 내역이 없습니다.";
  }

  const orderListText = activeOrders.map(o => {
    const priceText = o.estimatedPrice 
      ? `${o.estimatedPrice.toLocaleString()}원` 
      : '미정';
    return `- 품목: ${o.itemName}, 카테고리: ${CATEGORY_LABELS[o.category]}, 수량: ${o.quantity}, 예상단가: ${priceText}, 요청자: ${o.requesterName}, 상태: ${o.status}`;
  }).join('\n');

  const prompt = `
    당신은 회사의 꼼꼼한 총무팀 관리자입니다. 다음은 직원들이 이번 달에 요청한 물품 목록입니다.
    
    목록:
    ${orderListText}

    다음 작업을 수행하여 결과를 마크다운 형식으로 깔끔하게 정리해주세요:
    1. **카테고리별 요약**: 각 카테고리별로 어떤 품목이 얼마나 요청되었는지 요약하세요.
    2. **중복/과다 요청 체크**: 동일하거나 유사한 품목이 여러 사람에 의해 요청되었는지 확인하고, 합산된 수량을 제안하세요.
    3. **예산 추정**: 각 품목의 예상 단가를 바탕으로 대략적인 총 주문 예상 금액을 계산해보세요. (가격이 미정인 항목은 제외하거나 대략적인 시세를 언급)
    4. **주문 이메일 초안**: 이 내용을 바탕으로 공급업체(혹은 상사)에게 보낼 주문 품의서 이메일 초안을 작성해주세요. (정중한 비즈니스 한국어 사용)
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    return response.text || "AI 응답을 생성하지 못했습니다.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
  }
};