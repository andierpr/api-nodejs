const pool = require('../db');

// Mapping do JSON recebido → JSON salvo no BD
function mapRequest(body) {
  if (!body) throw new Error('Body é obrigatório');
  return {
    orderId: body.numeroPedido,
    value: body.valorTotal,
    creationDate: new Date(body.dataCriacao || Date.now()).toISOString(),
    items: Array.isArray(body.items) ? body.items.map(i => ({
      productId: parseInt(i.idItem, 10),
      quantity: parseInt(i.quantidadeItem, 10),
      price: i.valorItem
    })) : []
  };
}

exports.createOrder = async (req, res) => {
  try {
    const order = mapRequest(req.body);
    if (!order.orderId) return res.status(400).json({ error: 'numeroPedido (orderId) é obrigatório.' });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        "INSERT INTO `Order` (orderId, value, creationDate) VALUES (?, ?, ?)",
        [order.orderId, order.value, order.creationDate.replace("T", " ").replace("Z", "")]
      );

      if (order.items && order.items.length > 0) {
        const values = order.items.map(it => [
          order.orderId,
          it.productId,
          it.quantity,
          it.price
        ]);
        await conn.query("INSERT INTO Items (orderId, productId, quantity, price) VALUES ?", [values]);
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      if (err && err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Já existe um pedido com esse orderId.' });
      }
      console.error(err);
      return res.status(500).json({ error: 'Erro interno ao criar pedido.' });
    } finally {
      conn.release();
    }

    res.status(201).json({ message: "Pedido criado com sucesso!", order });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erro ao criar pedido." });
  }
};

exports.getOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!orderId) return res.status(400).json({ error: 'orderId obrigatório na URL.' });

    const [orders] = await pool.query("SELECT orderId, value, creationDate FROM `Order` WHERE orderId = ?", [orderId]);
    if (!orders || orders.length === 0) return res.status(404).json({ error: 'Pedido não encontrado.' });

    const order = orders[0];
    const [items] = await pool.query("SELECT productId, quantity, price FROM Items WHERE orderId = ?", [orderId]);

    res.json({
      orderId: order.orderId,
      value: Number(order.value),
      creationDate: new Date(order.creationDate).toISOString(),
      items: items.map(it => ({ productId: it.productId, quantity: it.quantity, price: Number(it.price) }))
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro ao buscar pedido.' });
  }
};

exports.listOrders = async (req, res) => {
  try {
    const [orders] = await pool.query("SELECT orderId, value, creationDate FROM `Order` ORDER BY creationDate DESC");
    const result = [];
    for (const o of orders) {
      const [items] = await pool.query("SELECT productId, quantity, price FROM Items WHERE orderId = ?", [o.orderId]);
      result.push({
        orderId: o.orderId,
        value: Number(o.value),
        creationDate: new Date(o.creationDate).toISOString(),
        items: items.map(it => ({ productId: it.productId, quantity: it.quantity, price: Number(it.price) }))
      });
    }
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro ao listar pedidos.' });
  }
};


// exports.updateOrder = async (req, res) => {
//   try {
//     const { orderId } = req.params;
//     if (!orderId) return res.status(400).json({ error: 'orderId obrigatório na URL.' });

//     const order = mapRequest(req.body);

//     const conn = await pool.getConnection();
//     try {
//       await conn.beginTransaction();

//       const [rows] = await conn.query("SELECT orderId FROM `Order` WHERE orderId = ?", [orderId]);
//       if (!rows || rows.length === 0) {
//         await conn.rollback();
//         return res.status(404).json({ error: 'Pedido não encontrado para atualizar.' });
//       }

//       await conn.query("UPDATE `Order` SET value = ?, creationDate = ? WHERE orderId = ?", [
//         order.value,
//         order.creationDate.replace("T", " ").replace("Z", ""),
//         orderId
//       ]);

//       await conn.query("DELETE FROM Items WHERE orderId = ?", [orderId]);

//       if (order.items && order.items.length > 0) {
//         const values = order.items.map(it => [orderId, it.productId, it.quantity, it.price]);
//         await conn.query("INSERT INTO Items (orderId, productId, quantity, price) VALUES ?", [values]);
//       }

//       await conn.commit();
//     } catch (err) {
//       await conn.rollback();
//       console.error(err);
//       return res.status(500).json({ error: 'Erro ao atualizar pedido.' });
//     } finally {
//       conn.release();
//     }

//     res.json({ message: 'Pedido atualizado com sucesso.' });

//   } catch (e) {
//     console.error(e);
//     res.status(500).json({ error: 'Erro ao atualizar pedido.' });
//   }
// };
exports.updateOrder = async (req, res) => {
  let conn;

  try {
    const { orderId } = req.params;
    if (!orderId) {
      return res.status(400).json({ error: "orderId obrigatório na URL." });
    }

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ error: "JSON inválido." });
    }

    // Map JSON para banco
    const items = Array.isArray(req.body.items)
      ? req.body.items
          .filter(i => i.idItem && i.quantidadeItem && i.valorItem)
          .map(i => ({
            productId: Number(i.idItem),
            quantity: Number(i.quantidadeItem),
            price: Number(i.valorItem)
          }))
      : [];

    const value = req.body.valorTotal !== undefined ? Number(req.body.valorTotal) : undefined;
    const creationDate = req.body.dataCriacao
      ? req.body.dataCriacao.replace("T", " ").replace("Z", "")
      : undefined;

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // Verifica se existe
    const [rows] = await conn.query("SELECT orderId FROM `Order` WHERE orderId = ?", [orderId]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ error: "Pedido não encontrado." });
    }

    // Atualiza campos apenas se vierem no JSON
    const updates = [];
    const updateValues = [];

    if (value !== undefined) {
      updates.push("value = ?");
      updateValues.push(value);
    }

    if (creationDate !== undefined) {
      updates.push("creationDate = ?");
      updateValues.push(creationDate);
    }

    if (updates.length > 0) {
      await conn.query(`UPDATE \`Order\` SET ${updates.join(", ")} WHERE orderId = ?`, [...updateValues, orderId]);
    }

    // Atualiza itens, se enviados
    if (items.length > 0) {
      await conn.query("DELETE FROM Items WHERE orderId = ?", [orderId]);

      const values = items.map(it => [orderId, it.productId, it.quantity, it.price]);
      await conn.query("INSERT INTO Items (orderId, productId, quantity, price) VALUES ?", [values]);
    }

    await conn.commit();
    return res.json({ message: "Pedido atualizado com sucesso." });

  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Erro updateOrder:", err);
    return res.status(500).json({ error: "Erro ao atualizar pedido." });
  } finally {
    if (conn) conn.release();
  }
};


exports.deleteOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!orderId) return res.status(400).json({ error: 'orderId obrigatório na URL.' });

    const [result] = await pool.query("DELETE FROM `Order` WHERE orderId = ?", [orderId]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Pedido não encontrado.' });

    res.json({ message: 'Pedido deletado com sucesso.' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro ao deletar pedido.' });
  }
};
