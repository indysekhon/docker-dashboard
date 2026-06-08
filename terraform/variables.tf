variable "aws_region" {
  description = "AWS region for all resources."
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Short project name used as a prefix on every named resource."
  type        = string
  default     = "monitoring-dashboard"
}

variable "environment" {
  description = "Deployment environment (e.g. dev, staging, prod)."
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC."
  type        = string
  default     = "10.20.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for public subnets (ALB + NAT lives here)."
  type        = list(string)
  default     = ["10.20.1.0/24", "10.20.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDR blocks for private subnets (ECS tasks + RDS)."
  type        = list(string)
  default     = ["10.20.11.0/24", "10.20.12.0/24"]
}

variable "availability_zones" {
  description = "AZs to spread subnets across. Must match the lengths of public_/private_subnet_cidrs."
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b"]
}

variable "backend_image_tag" {
  description = "Image tag to deploy for the backend service."
  type        = string
  default     = "latest"
}

variable "frontend_image_tag" {
  description = "Image tag to deploy for the frontend service."
  type        = string
  default     = "latest"
}

variable "backend_cpu" {
  description = "Fargate CPU units for the backend task."
  type        = number
  default     = 256
}

variable "backend_memory" {
  description = "Fargate memory (MiB) for the backend task."
  type        = number
  default     = 512
}

variable "frontend_cpu" {
  description = "Fargate CPU units for the frontend task."
  type        = number
  default     = 256
}

variable "frontend_memory" {
  description = "Fargate memory (MiB) for the frontend task."
  type        = number
  default     = 512
}

variable "backend_desired_count" {
  description = "Number of backend tasks to run."
  type        = number
  default     = 1
}

variable "frontend_desired_count" {
  description = "Number of frontend tasks to run."
  type        = number
  default     = 1
}

variable "cost_optimized" {
  description = <<-EOT
    When true, drops the NAT Gateway (~$32/mo) and places ECS tasks in PUBLIC
    subnets with public IPs so they can pull images directly from ECR.
    Set to false for a production-grade HA layout (private subnets + NAT).
  EOT
  type        = bool
  default     = true
}

variable "log_retention_days" {
  description = "CloudWatch log retention. Keep this low for demo deploys."
  type        = number
  default     = 1
}

variable "db_name" {
  description = "Initial database name on the RDS instance."
  type        = string
  default     = "monitoring"
}

variable "db_username" {
  description = "Master username for the RDS instance."
  type        = string
  default     = "monitoring"
}

variable "db_instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t3.micro"
}

variable "db_allocated_storage" {
  description = "Allocated storage in GB for the RDS instance."
  type        = number
  default     = 20
}
