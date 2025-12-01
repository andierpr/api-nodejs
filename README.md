# Order API - Node.js + Express + MySQL

## Sobre o Projeto
API REST para gerenciamento de pedidos com CRUD completo, mapeamento de dados e documentação via Swagger UI.

## Tecnologias
- Node.js
- Express
- MySQL
- Swagger UI
- dotenv

## Instalação

1. Instale Node.js (v16+) e MySQL.
2. Clone ou copie os arquivos para uma pasta e abra o terminal nessa pasta.
3. Configure o arquivo `.env` com suas credenciais MySQL.
4. Importe o banco e tabelas usando `sql/schema.sql`.
5. Execute `npm install`.
6. Rode em dev: `npm run dev` ou `npm start`.

## Endpoints

- POST   /order         -> cria pedido (mapping do payload)
- GET    /order/:orderId-> busca pedido por id
- GET    /order/list    -> lista todos os pedidos
- PUT    /order/:orderId-> atualiza pedido (substitui items)
- DELETE /order/:orderId-> deleta pedido

## Exemplo payload (body para POST /order)
{
  "numeroPedido": "v10089015vdb-01",
  "valorTotal": 10000,
  "dataCriacao": "2023-07-19T12:24:11.5299601+00:00",
  "items": [
    {
      "idItem": "2434",
      "quantidadeItem": 1,
      "valorItem": 1000
    }
  ]
}

## Swagger UI
Após rodar a API acesse: http://localhost:3000/api-docs

