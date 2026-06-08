output "alb_dns_name" {
  description = "Public DNS name of the application load balancer."
  value       = aws_lb.main.dns_name
}

output "alb_url" {
  description = "HTTP URL of the dashboard."
  value       = "http://${aws_lb.main.dns_name}"
}

output "rds_endpoint" {
  description = "RDS Postgres endpoint (host:port)."
  value       = "${aws_db_instance.postgres.address}:${aws_db_instance.postgres.port}"
}

output "rds_address" {
  description = "RDS Postgres hostname."
  value       = aws_db_instance.postgres.address
}

output "ecr_backend_repository_url" {
  description = "ECR repo URL for the backend image."
  value       = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_repository_url" {
  description = "ECR repo URL for the frontend image."
  value       = aws_ecr_repository.frontend.repository_url
}

output "ecs_cluster_name" {
  description = "ECS cluster name (use in CI/CD deploy step)."
  value       = aws_ecs_cluster.main.name
}

output "backend_service_name" {
  description = "ECS service name for the backend."
  value       = aws_ecs_service.backend.name
}

output "frontend_service_name" {
  description = "ECS service name for the frontend."
  value       = aws_ecs_service.frontend.name
}

output "db_password_secret_arn" {
  description = "Secrets Manager ARN holding the generated RDS password."
  value       = aws_secretsmanager_secret.db_password.arn
  sensitive   = true
}
