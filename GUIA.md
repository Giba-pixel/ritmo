# Ritmo · como publicar (uns 15 minutos)

## 1. Colocar os arquivos no GitHub
1. No GitHub, crie um repositório **privado** chamado `ritmo`.
2. Envie o conteúdo do zip, mantendo as pastas `api` e `lib`.

## 2. Publicar na Vercel
1. Na Vercel: **Add New > Project**, importe o repositório `ritmo`, preset **Other**, e clique em **Deploy**.

## 3. Criar o banco
1. No projeto: **Storage > Create Database > Neon (Postgres)**, plano gratuito, região São Paulo.
2. Conecte ao projeto. A variável `DATABASE_URL` é criada automaticamente.
3. As tabelas são criadas pelo próprio app. Não há script para rodar.

## 4. Definir o administrador
Em **Settings > Environment Variables**, crie:
- `ADMIN_EMAIL`: o seu e-mail
- `ADMIN_CODIGO`: um código secreto seu, longo (ex.: 12 letras e números)

Depois vá em **Deployments > Redeploy**.

## 5. Primeiro acesso
Abra o endereço do app e crie a conta do administrador com o mesmo e-mail e código.

## 6. Instalar
- Android ou computador: Chrome, menu ⋮, **Instalar app**.
- iPhone: Safari, botão **Compartilhar**, **Adicionar à Tela de Início**.

## 7. Convidar pessoas
Aba **Pessoas** > cadastrar > **Enviar no WhatsApp**. A pessoa abre o link, informa e-mail e código e cria a senha.

## Importante
- **Privacidade:** no app, peso e alimentação só aparecem para o dono. Como dono do banco, porém, você tem acesso técnico a tudo pelo painel da Neon. Avise quem usar.
- **Senha esquecida:** em Pessoas > Opções > Redefinir senha, envie o novo código **somente à própria pessoa**. Se for a sua, use "Tenho um código de convite" com seu e-mail e o `ADMIN_CODIGO`.
- **Uso comercial:** o plano gratuito da Vercel é para uso pessoal, não comercial.
