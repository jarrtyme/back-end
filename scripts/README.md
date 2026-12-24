# 管理员账号

在后端根目录执行。脚本使用 `.env` 配置的数据库，先确认目标环境。公开注册只创建普通用户。

1. 用 `npm run list:super-admins` 查看已有超级管理员。
2. 将下方用户名和邮箱替换为自己的信息。密码使用 6 至 20 个字符，终端输入时隐藏。
3. 若已有超级管理员，确认需要新增后输入 y。用户名和邮箱必须唯一。

```zsh
read -rs 'admin_password?请输入新密码 > '
printf '\n'
npm run create:super-admin -- myadmin me@example.com "$admin_password"
unset admin_password
```

创建后使用用户名和密码登录。脚本通过命令行参数传递密码，执行期间同机进程可能看到参数。
